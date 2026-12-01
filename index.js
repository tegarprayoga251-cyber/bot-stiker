const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const P = require('pino');
const QRCode = require('qrcode');
const express = require('express');

const app = express();
let qrDataUrl = null;

app.get('/', async (req, res) => {
    if (!qrDataUrl) return res.send('<h1>BOT READY BOS! UDAH KONEK!</h1>');
    res.send(`<html><body style="display:flex;justify-content:center;align-items:center;height:100vh;flex-direction:column"><h1>SCAN QR INI DI WA</h1><img src="${qrDataUrl}" style="width:300px;height:300px"><p>Refresh kalo udah discan</p></body></html>`);
});
app.listen(process.env.PORT || 3000, () => console.log('Web server jalan'));

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    const sock = makeWASocket({ auth: state, logger: P({ level: 'silent' }), browser: ["Ubuntu","Chrome","20.0.04"] });
    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (u) => {
        const { connection, qr } = u;
        if (qr) {
            qrDataUrl = await QRCode.toDataURL(qr);
            console.log('QR SIAP! BUKA LINK RAILWAY LU BIAR BISA DISCSCAN!');
        }
        console.log('Status:', connection);
        if (connection === 'open') {
            qrDataUrl = null;
            console.log('BOT READY BOS!');
        }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m?.message) return;
        const jid = m.key.remoteJid;
        console.log('PESAN MASUK:', jid);
        try {
            if (m.message.imageMessage) {
                const { downloadMediaMessage } = require('@whiskeysockets/baileys');
                let buff = await downloadMediaMessage(m, 'buffer', {}, { logger: P({ level: 'silent' }), reuploadRequest: sock.updateMediaMessage });
                await sock.sendMessage(jid, { sticker: buff });
            } else if (!m.key.fromMe) {
                await sock.sendMessage(jid, { text: 'Bot aktif! Kirim gambar jadi stiker bro!' });
            }
        } catch(e){ console.log(e) }
    });
}
startBot();
