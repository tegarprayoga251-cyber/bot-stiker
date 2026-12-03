const express = require('express');
const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const QRCode = require('qrcode');
const P = require('pino');

const app = express();
let qrCodeData = '';

app.get('/', (req, res) => {
  if(qrCodeData) return res.send(`<h2>Scan QR Bot</h2><img src="${qrCodeData}"><br><a href="/">Refresh</a>`);
  res.send('BOT AKTIF ✅ - Kalo belum konek, tunggu QR muncul di log');
});
app.get('/health', (req,res) => res.send('OK'));
app.listen(process.env.PORT || 3000, () => console.log('Web server jalan'));

async function startBot() {
  const { version } = await fetchLatestBaileysVersion();
  const { state, saveCreds } = await useMultiFileAuthState('./session');
  const sock = makeWASocket({ version, auth: state, logger: P({ level: 'silent' }) });
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;
    if(qr) {
      qrCodeData = await QRCode.toDataURL(qr);
      console.log('QR ADA - BUKA LINK RAILWAY LU BUAT SCAN');
    }
    if(connection === 'close') {
      const status = lastDisconnect?.error?.output?.statusCode;
      console.log('Putus, kode:', status);
      if(status !== 401) setTimeout(startBot, 5000);
    }
    if(connection === 'open') {
      console.log('BOT KONEK ✅');
      qrCodeData = '';
    }
    if(connection) console.log('Status:', connection);
  });

  sock.ev.on('messages.upsert', async ({messages}) => {
    const m = messages[0];
    if(!m.message || m.key.fromMe) return;
    const from = m.key.remoteJid;
    if(m.message.imageMessage || m.message.videoMessage) {
      try {
        const buff = await sock.downloadMediaMessage(m);
        await sock.sendMessage(from, {sticker: buff});
      } catch(e){}
    }
  });
}
startBot();
