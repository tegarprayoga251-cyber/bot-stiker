const { default: makeWASocket, useMultiFileAuthState, downloadMediaMessage } = require('@whiskeysockets/baileys');
const P = require('pino');

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    const sock = makeWASocket({
        auth: state,
        logger: P({ level: 'silent' }),
        browser: ['Chrome','Chrome','1.0']
    });
    sock.ev.on('creds.update', saveCreds);

    if (!state.creds.registered) {
        console.log('BELUM REGISTER, MINTA PAIRING...');
        setTimeout(async () => {
            let code = await sock.requestPairingCode('6285139276591');
            console.log('==============================');
            console.log('KODE PAIRING: ' + code);
            console.log('==============================');
        }, 5000);
    }

    sock.ev.on('connection.update', (up) => {
        console.log('Status:', up.connection);
        if (up.connection === 'open') console.log('BOT READY BOS!');
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0];
        if (!msg) return;
        console.log('PESAN MASUK DARI:', msg.key.remoteJid);
        let jid = msg.key.remoteJid;
        try {
            if (msg.message?.imageMessage) {
                let buff = await downloadMediaMessage(msg, 'buffer', {}, { logger: P({ level: 'silent' }), reuploadRequest: sock.updateMediaMessage });
                await sock.sendMessage(jid, { sticker: buff });
                console.log('STIKER TERKIRIM');
            } else {
                await sock.sendMessage(jid, { text: 'Bot aktif! Kirim gambar bro jadi stiker' });
            }
        } catch(e){ console.log(e) }
    });
}
startBot();
