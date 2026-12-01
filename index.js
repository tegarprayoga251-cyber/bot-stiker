const { default: makeWASocket, useMultiFileAuthState, downloadMediaMessage } = require('@whiskeysockets/baileys');
const P = require('pino');

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth');
    const sock = makeWASocket({ auth: state, logger: P({ level: 'silent' }) });
    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (u) => {
        if (u.connection === 'open') console.log('BOT READY BOS!');
        if (u.connection === 'close') startBot();
    });

    sock.ev.on('messages.upsert', async (chatUpdate) => {
        try {
            const m = chatUpdate.messages[0];
            if (!m.message || m.key.fromMe) return;
            
            const from = m.key.remoteJid;
            console.log('PESAN MASUK DARI:', from);
            
            // Kalo ada gambar
            const messageType = Object.keys(m.message)[0];
            console.log('TIPE PESAN:', messageType);
            
            if (messageType === 'imageMessage' || m.message.imageMessage) {
                console.log('ADA GAMBAR, BIKIN STIKER...');
                const buffer = await downloadMediaMessage(m, 'buffer', {}, { 
                    logger: P({ level: 'silent' }), 
                    reuploadRequest: sock.updateMediaMessage 
                });
                await sock.sendMessage(from, { sticker: buffer }, { quoted: m });
                console.log('STIKER TERKIRIM!');
            } 
            else if (m.message.conversation || m.message.extendedTextMessage) {
                const text = m.message.conversation || m.message.extendedTextMessage.text;
                if (text.toLowerCase() === 'ping') {
                    await sock.sendMessage(from, { text: 'pong bro bot aktif!' }, { quoted: m });
                }
            }
        } catch (err) {
            console.log('ERROR:', err);
        }
    });
}
startBot();
