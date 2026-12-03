const fs = require('fs')
if(fs.existsSync('./session')){
  try{ fs.rmSync('./session', {recursive:true, force:true}); console.log('OLD SESSION CLEANED') }catch(e){}
}
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, makeCacheableSignalKeyStore, fetchLatestBaileysVersion, downloadMediaMessage } = require('@whiskeysockets/baileys')
const express = require('express')
const pino = require('pino')
const { PDFDocument, StandardFonts } = require('pdf-lib')
const mammoth = require('mammoth')
const pdfParse = require('pdf-parse')
const { Document, Packer, Paragraph, TextRun } = require('docx')

const app = express()
app.get('/', (req,res)=> res.send('BOT UTILITY ON ✅ - 6285139276591'))
app.listen(process.env.PORT || 3000)

const MY_NUMBER = process.env.BOT_NUMBER || '6285139276591'
console.log('BOT STARTING FOR', MY_NUMBER)
const userState = {}

async function imageToPdfBuffer(imageBuffer){
  const pdfDoc = await PDFDocument.create()
  let image
  try{ image = await pdfDoc.embedJpg(imageBuffer) }catch{ image = await pdfDoc.embedPng(imageBuffer) }
  const page = pdfDoc.addPage([image.width, image.height])
  page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height })
  return Buffer.from(await pdfDoc.save())
}
async function textToPdfBuffer(text){
  const pdfDoc = await PDFDocument.create()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  let page = pdfDoc.addPage([595, 842])
  const fontSize = 12
  let y = 800
  const lines = text.match(/.{1,90}/g) || [text]
  for(let line of lines){
    if(y < 30){ page = pdfDoc.addPage([595, 842]); y = 800 }
    page.drawText(line, { x: 40, y, size: fontSize, font })
    y -= 18
  }
  return Buffer.from(await pdfDoc.save())
}

async function startBot(){
  const { version } = await fetchLatestBaileysVersion()
  const { state, saveCreds } = await useMultiFileAuthState('./session')
  const sock = makeWASocket({ version, auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, pino({level:"silent"})) }, logger: pino({level:"silent"}), browser: ["Ubuntu","Chrome","20.0.04"] })
  if(!state.creds.registered){
    setTimeout(async()=>{
      try{
        const code = await sock.requestPairingCode(MY_NUMBER)
        console.log(`\n====================\nPAIRING CODE UNTUK ${MY_NUMBER}\nCODE: ${code}\n====================\n`)
      }catch(e){ console.log('GAGAL MINTA CODE', e) }
    }, 5000)
  }
  sock.ev.on('connection.update', async (u)=>{
    if(u.connection === 'close' && u.lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut){ setTimeout(startBot, 3000) }
    if(u.connection === 'open'){ console.log('BOT KONEK BOS! ✅') }
  })
  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('messages.upsert', async ({messages})=>{
    try{
      const m = messages[0]; if(!m.message || m.key.fromMe) return
      const from = m.key.remoteJid
      let text = (m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || "").trim()
      let lower = text.toLowerCase()
      let st = userState[from] || {}

      if(['menu','halo','hai','help','bot','p','start'].includes(lower)){
        userState[from] = {}
        return sock.sendMessage(from, { text: `*BOT UTILITY* 📁 - ${MY_NUMBER}\n\n*1.* FOTO ke PDF\n*2.* WORD ke PDF\n*3.* PDF ke WORD\n*4.* CEK PLAT\n*5.* CEK NOMOR\n\nKetik angkanya` }, {quoted:m})
      }

      // 1. FOTO KE PDF - FIX ANTI RUSAK
      if(lower === '1'){ userState[from] = { action: 'foto2pdf', step: 'wait_title' }; return sock.sendMessage(from, { text: '*1. FOTO ke PDF* 🖼️\nKirim *judul* PDF nya dulu kak.' }, {quoted:m}) }
      if(st.action === 'foto2pdf' && st.step === 'wait_title'){ userState[from] = { action: 'foto2pdf', step: 'wait_file', title: text }; return sock.sendMessage(from, { text: `Judul: *${text}.pdf* ✅\nSekarang kirim fotonya kak.` }, {quoted:m}) }
      if(st.action === 'foto2pdf' && st.step === 'wait_file' && m.message.imageMessage){
        await sock.sendMessage(from, { text: '⏳ Lagi bikin PDF asli...' }, {quoted:m})
        const buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: pino({level:"silent"}), reuploadRequest: sock.updateMediaMessage })
        const pdfBuffer = await imageToPdfBuffer(buffer)
        const judul = st.title.replace(/[^a-zA-Z0-9 ]/g,'') || 'hasil'
        await sock.sendMessage(from, { document: pdfBuffer, fileName: `${judul}.pdf`, mimetype: 'application/pdf' }, {quoted:m}); userState[from] = {}; return
      }

      // 2. WORD KE PDF
      if(lower === '2'){ userState[from] = { action: 'word2pdf', step: 'wait_file' }; return sock.sendMessage(from, { text: '*2. WORD ke PDF* 📄\nKirim file .docx nya kak.' }, {quoted:m}) }
      if(st.action === 'word2pdf' && m.message.documentMessage){
        await sock.sendMessage(from, { text: '⏳ Convert WORD ke PDF...' }, {quoted:m})
        const buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: pino({level:"silent"}), reuploadRequest: sock.updateMediaMessage })
        const result = await mammoth.extractRawText({buffer})
        const pdfBuffer = await textToPdfBuffer(result.value)
        await sock.sendMessage(from, { document: pdfBuffer, fileName: `hasil.pdf`, mimetype: 'application/pdf' }, {quoted:m}); userState[from] = {}; return
      }

      // 3. PDF KE WORD
      if(lower === '3'){ userState[from] = { action: 'pdf2word', step: 'wait_file' }; return sock.sendMessage(from, { text: '*3. PDF ke WORD* 📝\nKirim file PDF nya kak.' }, {quoted:m}) }
      if(st.action === 'pdf2word' && m.message.documentMessage){
        await sock.sendMessage(from, { text: '⏳ Convert PDF ke WORD...' }, {quoted:m})
        const buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: pino({level:"silent"}), reuploadRequest: sock.updateMediaMessage })
        const data = await pdfParse(buffer)
        const doc = new Document({ sections: [{ children: [new Paragraph({ children: [new TextRun(data.text.slice(0,5000))] })] }] })
        const docBuffer = await Packer.toBuffer(doc)
        await sock.sendMessage(from, { document: docBuffer, fileName: `hasil.docx`, mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }, {quoted:m}); userState[from] = {}; return
      }

    }catch(e){ console.log('ERROR:', e) }
  })
}
startBot()
