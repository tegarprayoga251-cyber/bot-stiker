const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const P = require('pino');

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    const sock = makeWASocket({
        auth: state,
        logger: P({ level: 'silent' }),
        browser: ["Ubuntu", "Chrome", "20.0.04"],
        syncFullHistory: false
    });
    sock.ev.on('creds.update', saveCreds);

    if (!sock.authState.creds.registered) {
        console.log('Nunggu koneksi stabil dulu 8 detik...');
        await new Promise(r => setTimeout(r, 8000));
        try {
            const code = await sock.requestPairingCode("6285139276591");
            console.log("\n=================================");
            console.log("KODE PAIRING LU: " + code);
            console.log("=================================\n");
            console.log("BURUAN MASUKIN DI WA, KODE CUMA 60 DETIK!");
        } catch (e) {
            console.log("GAGAL MINTA KODE, TUNGGU 5 MENIT LAGI YA:", e.message);
            console.log("JANGAN SPAM REDEPLOY!");
        }
    }

    sock.ev.on('connection.update', async (s) => {
        console.log("Status koneksi:", s.connection);
        if (s.connection === 'open') {
            console.log('BOT READY BOS! UDAH AKTIF!');
        }
        if (s.connection === 'close') {
            console.log('Koneksi ketutup, restart...');
            // jangan langsung restart kalo error 428
            await new Promise(r => setTimeout(r, 10000));
            startBot();
        }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m?.message) return;
        const jid = m.key.remoteJid;
        console.log("PESAN MASUK DARI:", jid);
        // auto respon
        if (m.message.imageMessage) {
            try {
                const { downloadMediaMessage } = require('@whiskeysockets/baileys');
                let buff = await downloadMediaMessage(m, 'buffer', {}, { logger: P({ level: 'silent' }), reuploadRequest: sock.updateMediaMessage });
                await sock.sendMessage(jid, { sticker: buff });
            } catch(e){ console.log(e) }
        } else {
            await sock.sendMessage(jid, { text: 'Bot aktif bro! kirim gambar jadi stiker' });
        }
    });
}
startBot();
