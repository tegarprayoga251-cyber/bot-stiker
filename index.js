const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const P = require('pino');

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth');
    const sock = makeWASocket({ 
        auth: state, 
        logger: P({ level: 'silent' }),
        printQRInTerminal: false
    });
    
    sock.ev.on('creds.update', saveCreds);

    // MINTA PAIRING CODE - GANTI NOMOR DIBAWAH!
    if (!sock.authState.creds.registered) {
        const phoneNumber = '6285139276591'; // <-- GANTI PAKE NOMOR LU, PAKE 62 BUKAN 0!
        setTimeout(async () => {
            try {
                const code = await sock.requestPairingCode(phoneNumber);
                console.log(`\n================================`);
                console.log(`KODE PAIRING LU: ${code}`);
                console.log(`================================`);
                console.log(`CARA: WA > Perangkat tertaut > Tautkan dengan nomor telepon > Masukin kode`);
            } catch(e){
                console.log('Gagal dapet code:', e);
            }
        }, 3000);
    }

    sock.ev.on('connection.update', async (u) => {
        const { connection } = u;
        if (connection === 'open') {
            console.log('BOT READY BRO! UDAH KESAMBUNG!');
        }
        if (connection === 'close') {
            startBot();
        }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m.message) return;
        try {
            if (m.message.imageMessage) {
                const buffer = await sock.downloadMediaMessage(m);
                await sock.sendMessage(m.key.remoteJid, { sticker: buffer }, { quoted: m });
            }
        } catch(e){ console.log(e) }
    });
}

startBot();
