const {
  default: makeWASocket,
  useMultiFileAuthState,
  extractMessage,
  jidNormalizedUser,
  jidDecode,
  downloadVideoForSoundSticker,
  convertVideoToSoundSticker,
  prepareWAMessageMedia,
  generateWAMessageFromContent,
  proto,
} = await import('@xbibzlibrary/whatsbibz');
const QRCode = (await import('qrcode')).default;
const pino = (await import('pino')).default;
const { addStickerMetadata } = await import('./sticker-metadata.js');

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const stickerErrors = {
  VIDEO_NOT_FOUND: 'Video tidak ditemukan. Kirim !sticker pada caption video atau balas video dengan !sticker.',
  UNSUPPORTED_VIDEO: 'Format tidak didukung. Gunakan video MP4/MOV.',
  VIDEO_TOO_LARGE: 'Video terlalu besar. Batas ukuran adalah 20 MiB.',
  STICKER_TOO_LARGE: 'Sticker terlalu besar setelah metadata watermark ditambahkan. Gunakan video yang lebih sederhana.',
  NO_AUDIO: 'Video tidak memiliki audio. Sticker suara wajib memakai video dengan audio.',
  SILENT_AUDIO: 'Bagian video yang dipilih tidak memiliki audio yang terdengar.',
  FFMPEG_NOT_FOUND: 'FFmpeg/FFprobe tidak ditemukan di server.',
};

function getOwnJids(sock) {
  return [sock.user?.id, sock.user?.lid]
    .filter(Boolean)
    .map((jid) => jidNormalizedUser(jid));
}

function getStickerError(error) {
  if (Object.hasOwn(stickerErrors, error?.code)) return stickerErrors[error.code];
  return `Gagal membuat sticker${error?.code ? ` (${error.code})` : ''}. Periksa format video dan coba lagi.`;
}

async function sendWatermarkedSoundSticker(sock, jid, video, options = {}) {
  const decodedJid = typeof jid === 'string' ? jidDecode(jid) : undefined;
  if (!decodedJid || !['s.whatsapp.net', 'lid', 'g.us'].includes(decodedJid.server)) {
    const error = new Error('Use a private-chat or group JID, not a status or newsletter.');
    error.code = 'BAD_JID';
    throw error;
  }
  if (!sock?.user?.id || typeof sock.waUploadToServer !== 'function' ||
      typeof sock.relayMessage !== 'function') {
    const error = new Error('An open socket with media upload and relay methods is required.');
    error.code = 'BAD_SOCKET';
    throw error;
  }

  const converted = await convertVideoToSoundSticker(video, options);
  const { stickerMessage } = await prepareWAMessageMedia({
    sticker: addStickerMetadata(converted.sticker),
    mimetype: 'image/webp',
    width: converted.width,
    height: converted.height,
    isAnimated: converted.isAnimated,
  }, { upload: sock.waUploadToServer });
  const { audioMessage } = await prepareWAMessageMedia({
    audio: converted.audio,
    mimetype: 'audio/ogg; codecs=opus',
    seconds: converted.seconds,
    ptt: false,
  }, { upload: sock.waUploadToServer });
  if (!stickerMessage?.directPath || !audioMessage?.directPath) {
    const error = new Error('One of the sound-sticker uploads did not return a direct path.');
    error.code = 'UPLOAD_FAILED';
    throw error;
  }
  stickerMessage.audioMessage = audioMessage;

  const quoted = options.quoted
    ? proto.WebMessageInfo.decode(
      proto.WebMessageInfo.encode(
        proto.WebMessageInfo.fromObject(options.quoted),
      ).finish(),
    )
    : undefined;
  const full = generateWAMessageFromContent(
    jid,
    { audioStickerMessage: { message: { stickerMessage } } },
    {
      userJid: sock.user.id,
      quoted,
      ephemeralExpiration: options.ephemeralExpiration,
    },
  );
  await sock.relayMessage(jid, full.message, { messageId: full.key.id });
  return full;
}

const { state, saveCreds } = await useMultiFileAuthState('auth');
const sock = makeWASocket({
  auth: state,
  logger,
  autoFollowChannel: false,
});

sock.ev.on('creds.update', saveCreds);

sock.ev.on('connection.update', async ({ connection, qr, lastDisconnect }) => {
  if (qr) {
    try {
      console.log(await QRCode.toString(qr, { type: 'terminal', small: true }));
    } catch (error) {
      logger.error({ err: error }, 'Failed to render login QR code');
    }
  }

  if (connection === 'open') logger.info('WhatsApp bot connected');
  if (connection === 'close') {
    logger.error(
      { statusCode: lastDisconnect?.error?.output?.statusCode },
      'WhatsApp connection closed; restart the bot to reconnect',
    );
  }
});

sock.ev.on('messages.upsert', async ({ messages, type }) => {
  if (type !== 'notify') return;

  for (const message of messages) {
    const jid = message.key?.remoteJid;
    if (!jid || !message.message) continue;

    if (message.key.fromMe) {
      const ownJids = getOwnJids(sock);
      if (!ownJids.includes(jidNormalizedUser(jid))) continue;
    }

    const command = (extractMessage(message)?.text || '').trim().toLowerCase();

    try {
      if (command === '!ping') {
        await sock.sendMessage(jid, { text: 'pong' }, { quoted: message });
      } else if (command === '!sticker') {
        await sock.sendMessage(
          jid,
          { text: 'Sedang membuat sticker...' },
          { quoted: message },
        );

        try {
          const video = await downloadVideoForSoundSticker(message, {
            mediaHost: sock.getMediaHost?.(),
          });
          await sendWatermarkedSoundSticker(sock, jid, video, {
            quoted: message,
            startSeconds: 0,
          });
        } catch (error) {
          logger.error(
            { code: error?.code || 'UNEXPECTED_ERROR' },
            'Sound-sticker creation failed',
          );
          await sock.sendMessage(
            jid,
            { text: getStickerError(error) },
            { quoted: message },
          );
        }
      }
    } catch (error) {
      logger.error({ err: error }, 'Failed to handle incoming message');
    }
  }
});
