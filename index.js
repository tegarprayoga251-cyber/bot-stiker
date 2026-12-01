const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const P = require('pino');

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth');
    const sock = makeWASocket({ 
        auth: state, 
        logger: P({ level: 'silent' })
    });
    
    sock.ev.on('creds.update', saveCreds);

    if (!sock.authState.creds.registered) {
        const phoneNumber = '6285139276591';
        setTimeout(async () => {
            try {
                const code = await sock.requestPairingCode(phoneNumber);
                console.log(`\n====================================`);
                console.log(`KODE PAIRING LU: ${code}`);
                console.log(`====================================\n`);
                console.log(`CARA: WA > Perangkat tertaut > Tautkan dengan nomor telepon`);
            } catch(e){
                console.log('Error:', e.message);
            }
        }, 4000);
    }

    sock.ev.on('connection.update', async (u) => {
        if (u.connection === 'open') {
            console.log('BOT READY BRO! UDAH KESAMBUNG!');
        }
        if (u.connection === 'close') {
            console.log('Koneksi putus, coba lagi...');
            startBot();
        }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m.message || m.key.fromMe) return;
        try {
            if (m.message.imageMessage) {
                const buffer = await sock.downloadMediaMessage(m);
                await sock.sendMessage(m.key.remoteJid, { sticker: buffer }, { quoted: m });
                console.log('Stiker terkirim!');
            }
        } catch(e){ console.log('Error stiker:', e) }
    });
}

startBot();
