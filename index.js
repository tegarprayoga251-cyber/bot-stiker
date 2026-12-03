const fs=require('fs');if(fs.existsSync('./session'))fs.rmSync('./session',{recursive:true,force:true})
const {default:makeWASocket,useMultiFileAuthState,DisconnectReason,makeCacheableSignalKeyStore,fetchLatestBaileysVersion,downloadMediaMessage}=require('@whiskeysockets/baileys')
const express=require('express');const pino=require('pino');const {PDFDocument,StandardFonts}=require('pdf-lib');const mammoth=require('mammoth');const pdfParse=require('pdf-parse');const {Document,Packer,Paragraph,TextRun}=require('docx');const qrcode=require('qrcode-terminal')
const app=express();app.get('/',(r,s)=>s.send('BOT QR READY'));app.listen(process.env.PORT||3000)
const userState={}
async function startBot(){
const {version}=await fetchLatestBaileysVersion();const {state,saveCreds}=await useMultiFileAuthState('./session')
const sock=makeWASocket({version,auth:{creds:state.creds,keys:makeCacheableSignalKeyStore(state.keys,pino({level:"silent"}))},logger:pino({level:"silent"}),browser:["Ubuntu","Chrome","20.0.04"]})
sock.ev.on('connection.update',u=>{if(u.qr){console.log('SCAN QR:');qrcode.generate(u.qr,{small:true})};if(u.connection=='close'&&u.lastDisconnect?.error?.output?.statusCode!==DisconnectReason.loggedOut)setTimeout(startBot,3000);if(u.connection=='open')console.log('KONEK ✅')})
sock.ev.on('creds.update',saveCreds)
sock.ev.on('messages.upsert',async({messages})=>{try{const m=messages[0];if(!m.message||m.key.fromMe)return;const from=m.key.remoteJid;const text=(m.message.conversation||m.message.extendedTextMessage?.text||'').trim().toLowerCase();const st=userState[from]||{}
if(['menu','halo','hai','bot','p'].includes(text)){userState[from]={};return sock.sendMessage(from,{text:`*BOT UTILITY*\n\n1. FOTO ke PDF\n2. WORD ke PDF\n3. PDF ke WORD`},{quoted:m})}
if(text=='1'){userState[from]={a:'f',s:'t'};return sock.sendMessage(from,{text:'Kirim judul file:'},{quoted:m})}
if(st.a=='f'&&st.s=='t'){userState[from]={a:'f',s:'f',t:text};return sock.sendMessage(from,{text:`Oke judul ${text}, kirim fotonya`},{quoted:m})}
if(st.a=='f'&&st.s=='f'&&m.message.imageMessage){const b=await downloadMediaMessage(m,'buffer',{},{logger:pino({level:"silent"}),reuploadRequest:sock.updateMediaMessage});const pdf=await PDFDocument.create();let img;try{img=await pdf.embedJpg(b)}catch{img=await pdf.embedPng(b)}const page=pdf.addPage([img.width,img.height]);page.drawImage(img,{x:0,y:0,width:img.width,height:img.height});const out=Buffer.from(await pdf.save());await sock.sendMessage(from,{document:out,fileName:`${st.t}.pdf`,mimetype:'application/pdf'},{quoted:m});userState[from]={};return}
}catch(e){console.log(e)}})}
startBot()
