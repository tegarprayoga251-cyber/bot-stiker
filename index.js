const express = require('express');
const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion, DisconnectReason } = require('@whiskeysockets/baileys');
const QRCode = require('qrcode');
const P = require('pino');

const app = express();
let qrImage = '';
let sock;

// 1. WEB SERVER BUAT RAILWAY - BIAR GAK 405 & SIGTERM
app.get('/', (req, res) => {
  if (qrImage) {
    res.send(`<h1>Bot Stiker Yoga - Scan QR</h1><img src="${qrImage}" width="300"/><br><p>Reload kalo QR expired</p>`);
  } else {
    res.send('BOT AKTIF ✅ - Sudah konek WhatsApp');
  }
});
app.get('/health', (req, res) => res.status(200).send('OK'));
app.get('/qr', (req, res) => {
  if (qrImage) res.send(`<img src="${qrImage}" width="350"/>`);
  else res.send('Bot sudah konek / tunggu QR baru');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Web server jalan di port ' + PORT));

// 2. BOT WA
async function startBot() {
  try {
    const { version } = await fetchLatestBaileysVersion();
    const { state, saveCreds } = await useMultiFileAuthState('session');
    
    sock = makeWASocket({
      version,
      auth: state,
      logger: P({ level: 'silent' }),
      printQRInTerminal: false,
      browser: ['Yoga Bot', 'Chrome', '1.0.0'],
      // Fix 405
      getMessage: async () => undefined
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (u) => {
      const { connection, lastDisconnect, qr } = u;
      
      if (qr) {
        qrImage = await QRCode.toDataURL(qr);
        console.log('QR baru - buka link Railway lu buat scan');
      }

      if (connection === 'close') {
        const code = lastDisconnect?.error?.output?.statusCode;
        console.log('Status: close, code:', code);
        
        // JANGAN PRINT "KETUTUP KARENA: 405" LAGI - INI YANG BIKIN LOOP
        if (code === DisconnectReason.loggedOut) {
          console.log('Logout, hapus folder session & scan ulang');
        } else {
          console.log('Reconnect 10 detik lagi...');
          setTimeout(startBot, 10000);
        }
      }
      
      if (connection === 'open') {
        console.log('Bot berhasil konek ✅');
        qrImage = '';
      }
      
      if (connection === 'connecting') {
        console.log('Status: connecting');
      }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
      const m = messages[0];
      if (!m.message || m.key.fromMe) return;
      const from = m.key.remoteJid;

      try {
        if (m.message.imageMessage || m.message.videoMessage) {
          const buffer = await sock.downloadMediaMessage(m);
          await sock.sendMessage(from, { sticker: buffer }, { quoted: m });
        }
        if (m.message.conversation?.toLowerCase() === '.ping') {
          await sock.sendMessage(from, { text: 'Bot aktif bro! ✅' });
        }
      } catch (e) { console.log('Error stiker:', e.message) }
    });

  } catch (err) {
    console.log('Error startBot:', err.message);
    setTimeout(startBot, 10000);
  }
}

startBot();

// Biar gak di-kill SIGTERM sama Railway
process.on('SIGTERM', () => {
  console.log('Dapet SIGTERM, tapi gak shutdown paksa');
});
