const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, makeCacheableSignalKeyStore, fetchLatestBaileysVersion, downloadMediaMessage } = require('@whiskeysockets/baileys')
const express = require('express')
const pino = require('pino')
const { PDFDocument, StandardFonts } = require('pdf-lib')
const mammoth = require('mammoth')
const pdfParse = require('pdf-parse')
const { Document, Packer, Paragraph, TextRun } = require('docx')

const app = express()
app.get('/',(req,res)=>res.send('BOT ON 6285139276591'))
app.listen(process.env.PORT||3000)

const MY_NUMBER = '6285139276591'
const userState = {}

function getDocMsg(m){
  if(m.message.documentMessage) return m.message.documentMessage
  if(m.message.documentWithCaptionMessage) return m.message.documentWithCaptionMessage.message.documentMessage
  if(m.message.imageMessage) return 'image'
  return null
}
async function imageToPdf(b){
  const pdf=await PDFDocument.create()
  let img; try{ img=await pdf.embedJpg(b) }catch{ img=await pdf.embedPng(b) }
  const page=pdf.addPage([img.width,img.height])
  page.drawImage(img,{x:0,y:0,width:img.width,height:img.height})
  return Buffer.from(await pdf.save())
}
async function textToPdfFast(text){
  const pdf=await PDFDocument.create()
  const font=await pdf.embedFont(StandardFonts.Helvetica)
  text=text.slice(0,25000).replace(/\r/g,'')
  const lines=[]
  text.split('\n').forEach(l=>{ if(!l) lines.push(''); else for(let i=0;i<l.length;i+=90) lines.push(l.slice(i,i+90)) })
  let page=pdf.addPage([595,842]), y=800
  for(let l of lines){ if(y<30){ page=pdf.addPage([595,842]); y=800 } page.drawText(l,{x:40,y,size:10,font}); y-=14 }
  return Buffer.from(await pdf.save())
}
async function startBot(){
  const { version }=await fetchLatestBaileysVersion()
  const { state, saveCreds }=await useMultiFileAuthState('./session')
  const sock=makeWASocket({version,auth:{creds:state.creds,keys:makeCacheableSignalKeyStore(state.keys,pino({level:"silent"}))},logger:pino({level:"silent"}),browser:["Ubuntu","Chrome","20.0.04"]})
  if(!state.creds.registered){
    console.log('MENUNGGU KONEKSI UNTUK PAIRING CODE...')
    setTimeout(async()=>{
      try{ const code=await sock.requestPairingCode(MY_NUMBER); console.log(`\n\nPAIRING CODE: ${code} - MASUKIN SEKARANG DI WA!\n\n`) }catch(e){ console.log('GAGAL MINTA CODE', e) }
    }, 8000)
  }
  sock.ev.on('connection.update',u=>{
    if(u.connection==='close'&&u.lastDisconnect?.error?.output?.statusCode!==DisconnectReason.loggedOut) setTimeout(startBot,3000)
    if(u.connection==='open') console.log('BOT KONEK BOS ✅')
  })
  sock.ev.on('creds.update',saveCreds)
  sock.ev.on('messages.upsert',async({messages})=>{
    try{
      const m=messages[0]; if(!m.message||m.key.fromMe) return
      const from=m.key.remoteJid
      const text=(m.message.conversation||m.message.extendedTextMessage?.text||m.message.imageMessage?.caption||m.message.documentMessage?.caption||m.message.documentWithCaptionMessage?.message?.documentMessage?.caption||'').trim()
      const lower=text.toLowerCase()
      const st=userState[from]||{}
      const doc=getDocMsg(m)
      if(['menu','halo','hai','bot','p','start'].includes(lower)){ userState[from]={}; return sock.sendMessage(from,{text:`*BOT UTILITY* ${MY_NUMBER}\n\n1. FOTO ke PDF\n2. WORD ke PDF\n3. PDF ke WORD`},{quoted:m}) }
      if(lower==='1'){ userState[from]={action:'foto2pdf',step:'wait_title'}; return sock.sendMessage(from,{text:'FOTO ke PDF - kirim judul'},{quoted:m}) }
      if(st.action==='foto2pdf'&&st.step==='wait_title'){ userState[from]={action:'foto2pdf',step:'wait_file',title:text}; return sock.sendMessage(from,{text:`Judul ${text}.pdf ✅ kirim fotonya`},{quoted:m}) }
      if(st.action==='foto2pdf'&&st.step==='wait_file'&&doc==='image'){
        const b=await downloadMediaMessage(m,'buffer',{},{logger:pino({level:"silent"}),reuploadRequest:sock.updateMediaMessage})
        const pdf=await imageToPdf(b)
        await sock.sendMessage(from,{document:pdf,fileName:`${st.title}.pdf`,mimetype:'application/pdf'},{quoted:m}); userState[from]={}; return
      }
      if(lower==='2'){ userState[from]={action:'word2pdf'}; return sock.sendMessage(from,{text:'WORD ke PDF - kirim .docx nya'},{quoted:m}) }
      if(st.action==='word2pdf'&&doc){
        const b=await downloadMediaMessage(m,'buffer',{},{logger:pino({level:"silent"}),reuploadRequest:sock.updateMediaMessage})
        const result=await mammoth.extractRawText({buffer:b})
        const pdf=await textToPdfFast(result.value)
        await sock.sendMessage(from,{document:pdf,fileName:'hasil.pdf',mimetype:'application/pdf'},{quoted:m}); userState[from]={}; return
      }
      if(lower==='3'){ userState[from]={action:'pdf2word'}; return sock.sendMessage(from,{text:'PDF ke WORD - kirim PDF nya'},{quoted:m}) }
      if(st.action==='pdf2word'&&doc){
        const b=await downloadMediaMessage(m,'buffer',{},{logger:pino({level:"silent"}),reuploadRequest:sock.updateMediaMessage})
        const data=await pdfParse(b)
        const docx=new Document({sections:[{children:[new Paragraph({children:[new TextRun(data.text.slice(0,20000)) ]})]}]})
        const out=await Packer.toBuffer(docx)
        await sock.sendMessage(from,{document:out,fileName:'hasil.docx',mimetype:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'},{quoted:m}); userState[from]={}; return
      }
    }catch(e){ console.log('ERROR:', e) }
  })
}
startBot()
