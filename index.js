const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const P = require('pino');
async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth');
    const sock = makeWASocket({ auth: state, logger: P({ level: 'silent' }), printQRInTerminal: false });
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', (u) => {
        if (u.qr) { console.log('SCAN QR INI BRO:'); qrcode.generate(u.qr, { small: true }); }
        if (u.connection === 'open') console.log('BOT READY BRO!');
        if (u.connection === 'close') startBot();
    });
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0]; if (!m.message) return;
        if (m.message.imageMessage || m.message.videoMessage) {
            const buf = await sock.downloadMediaMessage(m);
            await sock.sendMessage(m.key.remoteJid, { sticker: buf }, { quoted: m });
        }
    });
}
startBot();
