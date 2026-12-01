const { default: makeWASocket, useMultiFileAuthState, downloadMediaMessage } = require('@whiskeysockets/baileys');
const P = require('pino');

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    const sock = makeWASocket({
        auth: state,
        logger: P({ level: 'silent' }),
        printQRInTerminal: false,
        browser: ['Chrome', 'Chrome', '1.0']
    });
    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (up) => {
        console.log('Connection:', up.connection);
        if (up.connection === 'open') {
            console.log('BOT READY BOS! SIAP TERIMA PESAN');
        }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0];
        if (!msg) return;
        console.log('DAPAT PESAN:', msg.key.remoteJid);
        const jid = msg.key.remoteJid;
        
        // LANGSUNG BALAS TANPA FILTER
        try {
            if (msg.message?.imageMessage) {
                console.log('Proses stiker...');
                let buffer = await downloadMediaMessage(msg, 'buffer', {}, { logger: console, reuploadRequest: sock.updateMediaMessage });
                await sock.sendMessage(jid, { sticker: buffer });
                console.log('Stiker done');
            } else {
                // Kalo bukan gambar, balas text biar tau bot hidup
                await sock.sendMessage(jid, { text: 'Masuk bro! Sekarang kirim gambar!' });
            }
        } catch (e) {
            console.log('Error balas:', e);
            await sock.sendMessage(jid, { text: 'Error bro: ' + e.message });
        }
    });
}
startBot();
