const {
  default: makeWASocket,
  useMultiFileAuthState,
  extractMessage,
  jidNormalizedUser,
  downloadVideoForSoundSticker,
  sendVideoAsSoundSticker,
} = await import('@xbibzlibrary/whatsbibz');
const QRCode = (await import('qrcode')).default;
const pino = (await import('pino')).default;

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const stickerErrors = {
  VIDEO_NOT_FOUND: 'Video tidak ditemukan. Kirim !sticker pada caption video atau balas video dengan !sticker.',
  UNSUPPORTED_VIDEO: 'Format tidak didukung. Gunakan video MP4/MOV.',
  VIDEO_TOO_LARGE: 'Video terlalu besar. Batas ukuran adalah 20 MiB.',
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
          await sendVideoAsSoundSticker(sock, jid, video, {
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
