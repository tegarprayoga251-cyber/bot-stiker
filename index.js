const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-gpu',
            '--single-process',
            '--no-zygote'
        ]
    }
});

client.on('qr', (qr) => {
    console.log('SCAN QR INI BRO:');
    qrcode.generate(qr, {small: true});
});

client.on('ready', () => {
    console.log('BOT READY BRO! ONLINE!');
});

client.on('message', async (msg) => {
    if (msg.hasMedia) {
        const media = await msg.downloadMedia();
        if (media) {
            client.sendMessage(msg.from, media, {sendMediaAsSticker: true, stickerName: 'bot-stiker', stickerAuthor: 'Tegar'});
        }
    }
});

client.initialize();
