const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const P = require('pino');
const QRCode = require('qrcode');
const express = require('express');

const app = express();
let qrImage = '';

app.get('/', (req, res) => {
  if (!qrImage) return res.send('<h1>BOT READY BOS! UDAH AKTIF!</h1><p>Jangan tutup tab ini</p>');
  res.send(`<center><h1>SCAN QR INI</h1><img src="${qrImage}" style="width:350px"><br><br><h3>Buka WA > Perangkat Tertaut > Tautkan</h3></center>`);
});
app.listen(process.env.PORT || 3000, () => console.log('Web server jalan'));

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baru'); // GANTI FOLDER BARU BIAR GA KORUP!
    const sock = makeWASocket({ 
        auth: state, 
        logger: P({ level: 'silent' }),
        browser: ["Ubuntu", "Chrome", "20.0.04"]
    });
    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (u) => {
        const { connection, lastDisconnect, qr } = u;
        console.log('Status:', connection);
        if (qr) {
            qrImage = await QRCode.toDataURL(qr);
            console.log('QR SIAP! BUKA LINK RAILWAY LU!');
        }
        if (connection === 'close') {
            const reason = lastDisconnect?.error?.output?.statusCode;
            console.log('KETUTUP KARENA:', reason);
            qrImage = '';
            // kalo bukan logout, reconnect 10 detik
            if (reason !== DisconnectReason.loggedOut) {
                console.log('Reconnect 10 detik lagi...');
                setTimeout(startBot, 10000);
            }
        }
        if (connection === 'open') {
            qrImage = '';
            console.log('BOT READY BOS! UDAH AKTIF!');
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
