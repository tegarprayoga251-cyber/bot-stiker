const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const P = require('pino');
const QRCode = require('qrcode');
const express = require('express');

const app = express();
let qrImage = '';
app.get('/', (req, res) => {
  if (!qrImage) return res.send('<h1>BOT AKTIF BOS!</h1>');
  res.send(`<center><h1>SCAN QR INI</h1><img src="${qrImage}" style="width:350px"><h3>WA > Perangkat Tertaut > Tautkan</h3></center>`);
});
app.listen(process.env.PORT || 3000, () => console.log('Web server jalan'));

async function startBot() {
    const { version } = await fetchLatestBaileysVersion();
    console.log('Pake WA versi:', version);
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_final');
    const sock = makeWASocket({ 
        version,
        auth: state, 
        logger: P({ level: 'silent' }),
        browser: ["Chrome","Windows","10"]
    });
    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (u) => {
        const { connection, lastDisconnect, qr } = u;
        console.log('Status:', connection);
        if (qr) {
            qrImage = await QRCode.toDataURL(qr);
            console.log('QR SIAP! BUKA DOMAIN RAILWAY LU!');
        }
        if (connection === 'close') {
            const code = lastDisconnect?.error?.output?.statusCode;
            console.log('KETUTUP KARENA:', code);
            qrImage = '';
            if (code !== DisconnectReason.loggedOut) setTimeout(startBot, 5000);
        }
        if (connection === 'open') {
            qrImage = '';
            console.log('BOT READY BOS!');
        }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m?.message) return;
        const jid = m.key.remoteJid;
        console.log('PESAN MASUK:', jid);
        if (m.message.imageMessage) {
            const { downloadMediaMessage } = require('@whiskeysockets/baileys');
            let buff = await downloadMediaMessage(m, 'buffer', {}, { logger: P({ level: 'silent' }), reuploadRequest: sock.updateMediaMessage });
            await sock.sendMessage(jid, { sticker: buff });
        }
    });
}
startBot();
