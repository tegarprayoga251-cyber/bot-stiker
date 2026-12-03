const fs=require('fs')
if(fs.existsSync('./session')) fs.rmSync('./session',{recursive:true,force:true})
const {default:makeWASocket,useMultiFileAuthState,DisconnectReason,makeCacheableSignalKeyStore,fetchLatestBaileysVersion,downloadMediaMessage}=require('@whiskeysockets/baileys')
const express=require('express')
const pino=require('pino')
const {PDFDocument}=require('pdf-lib')
const QRCode=require('qrcode')

const app=express()
let lastQR=null
let isConnected=false

app.get('/',async(req,res)=>{
  if(isConnected) return res.send('<h1>BOT KONEK ✅ JANGAN RE-DEPLOY LAGI</h1>')
  if(!lastQR) return res.send('<h1>Tunggu QR... refresh 5 detik</h1><script>setTimeout(()=>location.reload(),5000)</script>')
  const qrImg=await QRCode.toDataURL(lastQR)
  res.send(`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="30"></head><body style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:sans-serif"><h2>SCAN QR INI</h2><p>Refresh otomatis 30 detik</p><img src="${qrImg}" style="width:300px;height:300px"><p>Buka WA > Perangkat Tertaut > Tautkan Perangkat</p></body></html>`)
})
app.listen(process.env.PORT||3000)

const userState={}
async function startBot(){
  const {version}=await fetchLatestBaileysVersion()
  const {state,saveCreds}=await useMultiFileAuthState('./session')
  const sock=makeWASocket({version,auth:{creds:state.creds,keys:makeCacheableSignalKeyStore(state.keys,pino({level:"silent"}))},logger:pino({level:"silent"}),browser:["Ubuntu","Chrome","20.0.04"]})
  sock.ev.on('connection.update',u=>{
    if(u.qr){lastQR=u.qr; console.log('QR UPDATE')}
    if(u.connection==='open'){isConnected=true; lastQR=null; console.log('KONEK BOS')}
    if(u.connection==='close'&&u.lastDisconnect?.error?.output?.statusCode!==DisconnectReason.loggedOut){isConnected=false; setTimeout(startBot,3000)}
  })
  sock.ev.on('creds.update',saveCreds)
  sock.ev.on('messages.upsert',async({messages})=>{
    try{
      const m=messages[0]; if(!m.message||m.key.fromMe) return
      const from=m.key.remoteJid
      const text=(m.message.conversation||m.message.extendedTextMessage?.text||m.message.imageMessage?.caption||'').trim().toLowerCase()
      const st=userState[from]||{}
      if(['menu','halo','hai','bot','p'].includes(text)){userState[from]={}; return sock.sendMessage(from,{text:`*BOT UTILITY*\n\n1. FOTO ke PDF\n2. WORD ke PDF\n3. PDF ke WORD`},{quoted:m})}
      if(text=='1'){userState[from]={a:'f',s:'t'}; return sock.sendMessage(from,{text:'Kirim judul:'},{quoted:m})}
      if(st.a=='f'&&st.s=='t'){userState[from]={a:'f',s:'f',t:text}; return sock.sendMessage(from,{text:`Judul ${text} oke, kirim foto`},{quoted:m})}
      if(st.a=='f'&&st.s=='f'&&m.message.imageMessage){
        const b=await downloadMediaMessage(m,'buffer',{},{logger:pino({level:"silent"}),reuploadRequest:sock.updateMediaMessage})
        const pdf=await PDFDocument.create(); let img; try{img=await pdf.embedJpg(b)}catch{img=await pdf.embedPng(b)}
        const page=pdf.addPage([img.width,img.height]); page.drawImage(img,{x:0,y:0,width:img.width,height:img.height})
        const out=Buffer.from(await pdf.save())
        await sock.sendMessage(from,{document:out,fileName:`${st.t}.pdf`,mimetype:'application/pdf'},{quoted:m}); userState[from]={}; return
      }
    }catch(e){console.log(e)}
  })
}
startBot()
