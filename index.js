const fs=require('fs')
if(fs.existsSync('./session')) fs.rmSync('./session',{recursive:true,force:true})
const {default:makeWASocket,useMultiFileAuthState,DisconnectReason,makeCacheableSignalKeyStore,fetchLatestBaileysVersion,downloadMediaMessage}=require('@whiskeysockets/baileys')
const express=require('express'); const pino=require('pino'); const {PDFDocument}=require('pdf-lib'); const mammoth=require('mammoth'); const pdfParse=require('pdf-parse'); const {Document,Packer,Paragraph,TextRun}=require('docx'); const QRCode=require('qrcode')
const app=express(); let lastQR=null; let isConnected=false
app.get('/',async(req,res)=>{
  if(isConnected) return res.send('<h1>BOT KONEK ✅</h1>')
  if(!lastQR) return res.send('<h1>Tunggu QR... auto refresh 5 detik</h1><script>setTimeout(()=>location.reload(),5000)</script>')
  const qrImg=await QRCode.toDataURL(lastQR)
  res.send(`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="25"></head><body style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:sans-serif"><h2>SCAN QR INI</h2><img src="${qrImg}" style="width:320px;height:320px"><p>WA > Perangkat Tertaut > Tautkan Perangkat</p><small>Auto refresh 25 detik</small></body></html>`)
})
app.listen(process.env.PORT||3000)
const userState={}
async function startBot(){
  const {version}=await fetchLatestBaileysVersion(); const {state,saveCreds}=await useMultiFileAuthState('./session')
  const sock=makeWASocket({version,auth:{creds:state.creds,keys:makeCacheableSignalKeyStore(state.keys,pino({level:"silent"}))},logger:pino({level:"silent"}),browser:["Ubuntu","Chrome","20.0.04"]})
  sock.ev.on('connection.update',u=>{ if(u.qr) lastQR=u.qr; if(u.connection==='open'){isConnected=true; lastQR=null; console.log('KONEK')} if(u.connection==='close'&&u.lastDisconnect?.error?.output?.statusCode!==DisconnectReason.loggedOut){isConnected=false; setTimeout(startBot,3000)}})
  sock.ev.on('creds.update',saveCreds)
  sock.ev.on('messages.upsert',async({messages})=>{
    try{
      const m=messages[0]; if(!m.message||m.key.fromMe) return
      const from=m.key.remoteJid
      const raw=(m.message.conversation||m.message.extendedTextMessage?.text||m.message.imageMessage?.caption||'').trim()
      const low=raw.toLowerCase()
      const st=userState[from]||{}
      
      if(['menu','halo','hai','bot','p','help'].includes(low)){ userState[from]={}; return sock.sendMessage(from,{text:`*BOT UTILITY*\n\n1. FOTO ke PDF\n2. WORD ke PDF\n3. PDF ke WORD (TURBO)\n\nKetik angka 1/2/3`},{quoted:m})}

      // 1. FOTO KE PDF
      if(low==='1'){ userState[from]={a:'img2pdf',s:'title'}; return sock.sendMessage(from,{text:'Oke FOTO ke PDF\nKirim JUDUL file:'},{quoted:m})}
      if(st.a==='img2pdf'&&st.s==='title'){ userState[from]={a:'img2pdf',s:'wait',t:raw}; return sock.sendMessage(from,{text:`Judul: *${raw}*\nSekarang kirim FOTONYA:`},{quoted:m})}
      if(st.a==='img2pdf'&&st.s==='wait'&&m.message.imageMessage){
        await sock.sendMessage(from,{text:'Proses foto ke pdf... ⏳'},{quoted:m})
        const b=await downloadMediaMessage(m,'buffer',{},{logger:pino({level:"silent"}),reuploadRequest:sock.updateMediaMessage})
        const pdf=await PDFDocument.create(); let img; try{img=await pdf.embedJpg(b)}catch{img=await pdf.embedPng(b)}
        const page=pdf.addPage([img.width,img.height]); page.drawImage(img,{x:0,y:0,width:img.width,height:img.height})
        const out=Buffer.from(await pdf.save())
        await sock.sendMessage(from,{document:out,fileName:`${st.t}.pdf`,mimetype:'application/pdf'},{quoted:m}); userState[from]={}; return
      }

      // 2. WORD KE PDF
      if(low==='2'){ userState[from]={a:'word2pdf'}; return sock.sendMessage(from,{text:'Kirim file WORD (.docx) nya:'},{quoted:m})}
      if(st.a==='word2pdf'&&m.message.documentMessage&&m.message.documentMessage.fileName.endsWith('.docx')){
        await sock.sendMessage(from,{text:'Proses word ke pdf... ⏳'},{quoted:m})
        const b=await downloadMediaMessage(m,'buffer',{},{logger:pino({level:"silent"}),reuploadRequest:sock.updateMediaMessage})
        const {value} = await mammoth.extractRawText({buffer:b})
        const pdf=await PDFDocument.create(); const font=await pdf.embedFont(require('pdf-lib').StandardFonts.Helvetica)
        let page=pdf.addPage(); let y=750; const lines=value.split('\n')
        for(const line of lines){ if(y<50){ page=pdf.addPage(); y=750} page.drawText(line.slice(0,100),{x:50,y,size:11,font}); y-=14}
        const out=Buffer.from(await pdf.save())
        await sock.sendMessage(from,{document:out,fileName:`${m.message.documentMessage.fileName.replace('.docx','.pdf')}`,mimetype:'application/pdf'},{quoted:m}); userState[from]={}; return
      }

      // 3. PDF KE WORD - VERSI TURBO
      if(low==='3'){ userState[from]={a:'pdf2word'}; return sock.sendMessage(from,{text:'Kirim file PDF nya (maks 10 halaman biar cepet):'},{quoted:m})}
      if(st.a==='pdf2word'&&m.message.documentMessage&&m.message.documentMessage.fileName.endsWith('.pdf')){
        await sock.sendMessage(from,{text:'Proses PDF ke WORD TURBO... ⚡ 5-10 detik'},{quoted:m})
        const b=await downloadMediaMessage(m,'buffer',{},{logger:pino({level:"silent"}),reuploadRequest:sock.updateMediaMessage})
        const data=await pdfParse(b) // ini udah paling cepet
        const paras=data.text.split('\n').filter(t=>t.trim()!=='').map(t=> new Paragraph({children:[new TextRun(t)]}))
        const doc=new Document({sections:[{children: paras.length?paras:[new Paragraph('Kosong')]}]})
        const out=await Packer.toBuffer(doc)
        await sock.sendMessage(from,{document:out,fileName:`${m.message.documentMessage.fileName.replace('.pdf','.docx')}`,mimetype:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'},{quoted:m}); userState[from]={}; return
      }

    }catch(e){ console.log(e); }
  })
}
startBot()
