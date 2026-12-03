const express = require('express');
const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const QRCode = require('qrcode');
const P = require('pino');

let app = express();
let qrImage = '';

app.get('/', (req, res) => {
  if (qrImage) {
    res.send(`<h1>BOT AKTIF - Scan QR di bawah</h1><img src="${qrImage}" /><br><a href="/qr">Lihat QR Besar</a>`);
  } else {
    res.send('BOT-STIKER YOGA AKTIF ✅ - Sudah konek atau tunggu QR');
  }
});

app.get('/qr', (req, res) => {
  if (qrImage) {
    res.send(`<img src="${qrImage}" style="width:300px"/>`);
  } else {
    res.send('QR belum ada / Bot sudah konek');
  }
});

app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

app.listen(process.env.PORT || 3000, () => {
  console.log('Web server jalan di port ' + (process.env.PORT || 3000));
});

async function startBot() {
  const { version } = await fetchLatestBaileysVersion();
  console.log('WA Version:', version);
  const { state, saveCreds } = await useMultiFileAuthState('session');
  const sock = makeWASocket({ version, auth: state, logger: P({ level: 'silent' }) });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (u) => {
    console.log('Status:', u.connection);
    if (u.qr) {
      qrImage = await QRCode.toDataURL(u.qr);
      console.log('QR Baru - buka web Railway lu buat scan');
    }
    if (u.connection === 'open') {
      console.log('Bot konek ✅');
      qrImage = '';
    }
    if (u.connection === 'close') {
      startBot();
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0];
    if (!m.message) return;
    const from = m.key.remoteJid;
    if (m.message.imageMessage || m.message.videoMessage) {
      const buffer = await sock.downloadMediaMessage(m);
      await sock.sendMessage(from, { sticker: buffer });
    }
  });
}

startBot();
