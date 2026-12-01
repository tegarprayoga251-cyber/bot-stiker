const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('baileys');
const P = require('pino');
const QRCode = require('qrcode');
const express = require('express');

const app = express();
let qrImage = '';
app.get('/', (req, res) => {
  if (!qrImage) return res.send('<h1>BOT AKTIF!</h1>');
  res.send(`<center><h1>SCAN QR INI BRO</h1><img src="${qrImage}" style="width:350px"><h3>WA > Perangkat Tertaut</h3></center>`);
});
app.listen(process.env.PORT || 3000, () => console.log('Web jalan'));

async function startBot() {
    const { version } = await fetchLatestBaileysVersion();
    console.log('WA Version:', version);
    const { state, saveCreds } = await useMultiFileAuthState('auth_final_fix');
    const sock = makeWASocket({ version, auth: state, logger: P({ level: 'silent' }) });
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', async (u) => {
        console.log('Status:', u.connection);
        if (u.qr) {
            qrImage = await QRCode.toDataURL(u.qr);
            console.log('QR SIAP! BUKA LINK DOMAIN LU!');
        }
        if (u.connection === 'close') {
            const code = u.lastDisconnect?.error?.output?.statusCode;
            console.log('KETUTUP KARENA:', code);
            qrImage = '';
            if (code !== DisconnectReason.loggedOut) setTimeout(startBot, 3000);
        }
        if (u.connection === 'open') {
            qrImage = '';
            console.log('BOT READY BOS!!!');
        }
    });
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m?.message) return;
        const jid = m.key.remoteJid;
        console.log('PESAN:', jid);
        if (m.message.imageMessage) {
            const { downloadMediaMessage } = require('baileys');
            let buff = await downloadMediaMessage(m, 'buffer', {}, { logger: P({ level: 'silent' }), reuploadRequest: sock.updateMediaMessage });
            await sock.sendMessage(jid, { sticker: buff });
        }
    });
}
startBot();
