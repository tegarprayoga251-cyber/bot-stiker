const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const P = require('pino');

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth');
    
    const sock = makeWASocket({
        auth: state,
        logger: P({ level: 'silent' }),
        printQRInTerminal: false
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, qr } = update;
        if (qr) {
            console.log('========== SCAN QR INI BRO ==========');
            qrcode.generate(qr, { small: true });
        }
        if (connection === 'open') {
            console.log('BOT READY BRO! ONLINE PAKE BAILEYS!');
        }
        if (connection === 'close') {
            console.log('Connection closed, reconnecting...');
            startBot();
        }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0];
        if (!msg.message) return;
        const from = msg.key.remoteJid;
        
        const imageMsg = msg.message.imageMessage;
        const videoMsg = msg.message.videoMessage;
        
        if (imageMsg || videoMsg) {
            console.log('Dapet media, bikin stiker...');
            const buffer = await sock.downloadMediaMessage(msg);
            await sock.sendMessage(from, { sticker: buffer }, { quoted: msg });
        }
    });
}

startBot();
console.log('Starting bot-stiker Baileys...');
