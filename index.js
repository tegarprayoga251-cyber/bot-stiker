const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const fs = require('fs');
const PDFDocument = require('pdfkit');
const pdfParse = require('pdf-parse');
const { Document, Packer, Paragraph, TextRun } = require('docx');
const mammoth = require('mammoth');
const axios = require('axios');

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] }
});

let userState = {};

client.on('qr', qr => qrcode.generate(qr, {small: true}));
client.on('ready', () => console.log('YOGA BOT 1-7 JALAN BRO! JUDUL CUSTOM'));

const MENU = `🤖 *YOGA BOT*
Solusi Digital Dalam Satu Bot

*MENU UTAMA:*
1. Buat Stiker 📸
2. Download TikTok 🎥
3. Stop Bot 🛑
4. Cek Nomor WA 🔍
5. Foto jadi PDF 📸➡️📄
6. PDF jadi Word 📄➡️📝
7. Word jadi PDF 📝➡️📄

Ketik 1-7`;

client.on('message', async msg => {
    const text = msg.body.trim();
    const from = msg.from;
    const lower = text.toLowerCase();

    if (['menu','/start','halo','p','halo bot'].includes(lower)) {
        client.sendMessage(from, MENU);
        return;
    }

    if (lower === '1') { userState[from] = { step: 'stiker' }; msg.reply('📸 *BUAT STIKER*\nKirim foto nya bro!'); return; }
    if (lower === '2') { userState[from] = { step: 'tiktok' }; msg.reply('🎥 *DOWNLOAD TIKTOK*\nKirim link TikTok nya!'); return; }
    if (lower === '3') { delete userState[from]; msg.reply('🛑 Bot di stop. Ketik menu buat lanjut'); return; }
    if (lower === '4') { userState[from] = { step: 'ceknomor' }; msg.reply('🔍 *CEK NOMOR WA*\nKirim nomor: 628xxxxx'); return; }
    if (lower === '5') { userState[from] = { step: 'foto-pdf-foto' }; msg.reply('📸➡️📄 *FOTO JADI PDF*\nKirim foto nya sekarang!'); return; }
    if (lower === '6') { userState[from] = { step: 'pdf-word' }; msg.reply('📄➡️📝 *PDF JADI WORD*\nKirim file PDF nya!'); return; }
    if (lower === '7') { userState[from] = { step: 'word-pdf' }; msg.reply('📝➡️📄 *WORD JADI PDF*\nKirim file Word .docx nya!'); return; }

    // CEK NOMOR
    if (userState[from]?.step === 'ceknomor') {
        let nomor = text.replace(/[^0-9]/g, '');
        if (nomor.startsWith('0')) nomor = '62' + nomor.slice(1);
        try {
            const id = await client.getNumberId(nomor);
            msg.reply(id ? `✅ Nomor *${nomor}* ada WA nya!` : `❌ Nomor *${nomor}* gak ada WA`);
        } catch { msg.reply('❌ Format nomor salah bro'); }
        delete userState[from];
        return;
    }

    // TIKTOK
    if (userState[from]?.step === 'tiktok' && lower.includes('tiktok')) {
        try {
            msg.reply('⏳ Lagi download...');
            const res = await axios.get(`https://tikwm.com/api/?url=${text}`);
            const media = await MessageMedia.fromUrl(res.data.data.play);
            await client.sendMessage(from, media, { caption: '✅ Beres bro!' });
        } catch { msg.reply('❌ Gagal download'); }
        delete userState[from];
        return;
    }

    // JIKA USER KETIK JUDUL SETELAH KIRIM FOTO
    if (userState[from]?.step === 'foto-pdf-nama') {
        const judul = text.replace(/[^a-zA-Z0-9 _-]/g, '').trim() || `Hasil_${Date.now()}`;
        const buffer = userState[from].buffer;
        try {
            msg.reply(`⏳ Bikin PDF dengan judul *${judul}.pdf*...`);
            const doc = new PDFDocument({ autoFirstPage: false });
            const outPath = `./${judul}.pdf`;
            const stream = fs.createWriteStream(outPath);
            doc.pipe(stream);
            const img = doc.openImage(buffer);
            doc.addPage({ size: [img.width, img.height] });
            doc.image(img, 0, 0);
            doc.end();
            await new Promise(r => stream.on('finish', r));
            await client.sendMessage(from, MessageMedia.fromFilePath(outPath), { sendMediaAsDocument: true, caption: `✅ Jadi bro! Judul: *${judul}.pdf*` });
            fs.unlinkSync(outPath);
        } catch (e) { console.log(e); msg.reply('❌ Gagal bikin PDF'); }
        delete userState[from];
        return;
    }

    if (msg.hasMedia) {
        const media = await msg.downloadMedia();
        const buffer = Buffer.from(media.data, 'base64');
        const state = userState[from]?.step;

        try {
            if (state === 'stiker') {
                await client.sendMessage(from, media, { sendMediaAsSticker: true, stickerName: 'YOGA BOT', stickerAuthor: 'Tegar' });
                delete userState[from];
            }

            // STEP 1: TERIMA FOTO, MINTA JUDUL
            if (state === 'foto-pdf-foto') {
                userState[from] = { step: 'foto-pdf-nama', buffer: buffer };
                msg.reply('✅ Foto diterima!\n\n✏️ *Mau dikasih judul apa PDF nya?*\nKetik judulnya, contoh: `Invoice Tegar` atau `Bukti TF Yoga`');
                return;
            }

            if (state === 'pdf-word') {
                msg.reply('⏳ Convert PDF ke Word...');
                const data = await pdfParse(buffer);
                const docx = new Document({ sections: [{ children: data.text.split('\n').map(t => new Paragraph({ children: [new TextRun(t || ' ')] })) }] });
                const b = await Packer.toBuffer(docx);
                const outPath = `./hasil_${Date.now()}.docx`;
                fs.writeFileSync(outPath, b);
                await client.sendMessage(from, MessageMedia.fromFilePath(outPath), { sendMediaAsDocument: true, caption: '✅ PDF jadi Word!' });
                fs.unlinkSync(outPath);
                delete userState[from];
            }

            if (state === 'word-pdf') {
                msg.reply('⏳ Convert Word ke PDF...');
                const outDocx = `./temp_${Date.now()}.docx`;
                fs.writeFileSync(outDocx, buffer);
                const result = await mammoth.extractRawText({ path: outDocx });
                const doc = new PDFDocument();
                const outPath = `./hasil_${Date.now()}.pdf`;
                const stream = fs.createWriteStream(outPath);
                doc.pipe(stream);
                doc.text(result.value || 'File kosong', { align: 'left' });
                doc.end();
                await new Promise(r => stream.on('finish', r));
                await client.sendMessage(from, MessageMedia.fromFilePath(outPath), { sendMediaAsDocument: true, caption: '✅ Word jadi PDF!' });
                fs.unlinkSync(outPath);
                fs.unlinkSync(outDocx);
                delete userState[from];
            }
        } catch (err) {
            console.log(err);
            msg.reply('❌ Gagal convert bro');
            delete userState[from];
        }
    }
});

client.initialize();
