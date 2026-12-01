# WhatsBibz self-chat bot

Bot WhatsApp sederhana untuk Node.js 20.18.1+ dengan `@xbibzlibrary/whatsbibz@2.1.0`.

## Jalankan

```sh
npm install
npm start
```

Pindai QR yang tampil di terminal dengan WhatsApp pada **Perangkat tertaut**. Kredensial disimpan di folder `auth/`; jangan bagikan atau commit folder tersebut. `autoFollowChannel` dinonaktifkan.

FFmpeg dan FFprobe harus tersedia di `PATH` agar fitur sticker dapat mengolah video.

## Perintah

- `!ping` membalas `pong`.
- `!sticker` pada caption video, atau sebagai balasan pada video, membuat sticker suara dari awal video. Maksimal 10 detik. video tanpa audio atau bagian audio yang hening akan gagal dengan pesan error.

Sticker yang dibuat menyimpan nama pack `WAStickerBot` dan publisher `https://github.com/Zephyrzr/WAStickerBot` di metadata sticker agar tampil sebagai watermark pada detail sticker WhatsApp.

Hanya perintah yang dikirim dari akun bot sendiri di chat pribadi akun itu yang diproses sebagai pesan dari diri sendiri pesan dari diri sendiri di chat lain diabaikan.

Saat instalasi, skrip postinstall menerapkan patch FPS animasi sound-sticker dari 12 menjadi 24 pada paket terpasang. Ini adalah script yang dapat memuat bot whastapp dapat membuat stiker bersuara.

<<<<<<< HEAD
=======
Saat instalasi, skrip postinstall menerapkan patch agar animasi sound-sticker dapat mencapai maksimal 60 FPS pada paket terpasang. FPS dapat diturunkan otomatis jika diperlukan agar ukuran sticker tetap di bawah batas WhatsApp.
>>>>>>> d285c5c (Patch FPS)
