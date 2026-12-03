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

// VERSI KILAT - 1 DETIK JADI
async function textToPdfBufferFast(text){
  const pdfDoc = await PDFDocument.create()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  // batasi 20000 karakter biar gak nge-hang kalo file skripsi
  text = text.slice(0, 20000).replace(/\r/g,'')
  const allLines = []
  text.split('\n').forEach(line=>{
    if(!line) allLines.push('')
    else {
      for(let i=0; i<line.length; i+=95){
        allLines.push(line.slice(i, i+95))
      }
    }
  })

  let page = pdfDoc.addPage([595, 842])
  let y = 800
  for(let i=0; i<allLines.length; i++){
    if(y < 30){
      page = pdfDoc.addPage([595, 842])
      y = 800
    }
    page.drawText(allLines[i], { x: 40, y, size: 10, font })
    y -= 14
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
        console.log(`CODE: ${code}`)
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
        return sock.sendMessage(from, { text: `*BOT UTILITY* 📁 - ${MY_NUMBER}\n\n*1.* FOTO ke PDF\n*2.* WORD ke PDF\n*3.* PDF ke WORD\n\nKetik angkanya` }, {quoted:m})
      }

      if(lower === '1'){ userState[from] = { action: 'foto2pdf', step: 'wait_title' }; return sock.sendMessage(from, { text: '*1. FOTO ke PDF* 🖼️\nKirim judulnya dulu kak.' }, {quoted:m}) }
      if(st.action === 'foto2pdf' && st.step === 'wait_title'){ userState[from] = { action: 'foto2pdf', step: 'wait_file', title: text }; return sock.sendMessage(from, { text: `Judul: *${text}.pdf* ✅\nKirim fotonya.` }, {quoted:m}) }
      if(st.action === 'foto2pdf' && st.step === 'wait_file' && m.message.imageMessage){
        const buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: pino({level:"silent"}), reuploadRequest: sock.updateMediaMessage })
        const pdfBuffer = await imageToPdfBuffer(buffer)
        await sock.sendMessage(from, { document: pdfBuffer, fileName: `${st.title}.pdf`, mimetype: 'application/pdf' }, {quoted:m}); userState[from] = {}; return
      }

      if(lower === '2'){ userState[from] = { action: 'word2pdf' }; return sock.sendMessage(from, { text: '*2. WORD ke PDF* 📄\nKirim file .docx nya (max 5MB ya kak)' }, {quoted:m}) }
      if(st.action === 'word2pdf' && m.message.documentMessage){
        const start = Date.now()
        await sock.sendMessage(from, { text: '⏳ Convert cepet...' }, {quoted:m})
        const buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: pino({level:"silent"}), reuploadRequest: sock.updateMediaMessage })
        console.log('DOCX size', buffer.length)
        const result = await mammoth.extractRawText({buffer})
        console.log('Text extracted', result.value.length, 'char')
        const pdfBuffer = await textToPdfBufferFast(result.value)
        console.log('PDF done in', Date.now()-start, 'ms')
        await sock.sendMessage(from, { document: pdfBuffer, fileName: `hasil.pdf`, mimetype: 'application/pdf' }, {quoted:m}); userState[from] = {}; return
      }

      if(lower === '3'){ userState[from] = { action: 'pdf2word' }; return sock.sendMessage(from, { text: '*3. PDF ke WORD* 📝\nKirim file PDF nya' }, {quoted:m}) }
      if(st.action === 'pdf2word' && m.message.documentMessage){
        const buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: pino({level:"silent"}), reuploadRequest: sock.updateMediaMessage })
        const data = await pdfParse(buffer)
        const doc = new Document({ sections: [{ children: [new Paragraph({ children: [new TextRun(data.text.slice(0,20000))] })] }] })
        const docBuffer = await Packer.toBuffer(doc)
        await sock.sendMessage(from, { document: docBuffer, fileName: `hasil.docx`, mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }, {quoted:m}); userState[from] = {}; return
      }

    }catch(e){ console.log('ERROR:', e); await sock.sendMessage(from, { text: '❌ Error: '+e.message }).catch(()=>{}) }
  })
}
startBot()
