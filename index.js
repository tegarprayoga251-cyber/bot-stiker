const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, makeCacheableSignalKeyStore, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys')
const express = require('express')
const fs = require('fs')
const pino = require('pino')
const app = express()

app.get('/', (req,res)=> res.send('<h1>BOT UDAH KONEK SUKSES ✅</h1><p>Jangan matiin Railway!</p>'))
app.listen(process.env.PORT || 3000)

async function startBot(){
  const { version } = await fetchLatestBaileysVersion()
  const { state, saveCreds } = await useMultiFileAuthState('./session')
  const sock = makeWASocket({ version, auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, pino({level:"silent"})) }, logger: pino({level:"silent"}), browser: ["Ubuntu","Chrome","20.0.04"] })
  
  sock.ev.on('connection.update', async (u)=>{
    const {connection, lastDisconnect} = u
    if(connection === 'close'){
      const code = lastDisconnect?.error?.output?.statusCode
      if(code !== DisconnectReason.loggedOut) setTimeout(startBot, 3000)
    }
    if(connection === 'open') console.log('BOT KONEK STABIL')
  })
  sock.ev.on('creds.update', saveCreds)

  // FITUR STIKER OTOMATIS
  sock.ev.on('messages.upsert', async ({messages})=>{
    const m = messages[0]
    if(!m.message || m.key.fromMe) return
    const isImage = m.message.imageMessage
    const isVideo = m.message.videoMessage
    const caption = (m.message.imageMessage?.caption || m.message.videoMessage?.caption || m.message.conversation || "").toLowerCase()
    
    if((isImage || isVideo) && caption.includes('stiker') || caption.includes('sticker') || caption === 's'){
      try{
        await sock.sendMessage(m.key.remoteJid, { react: { text: "⏳", key: m.key } })
        const buffer = isImage ? await sock.downloadMediaMessage(m) : await sock.downloadMediaMessage(m)
        await sock.sendMessage(m.key.remoteJid, { sticker: buffer }, { quoted: m })
      }catch(e){ console.log(e) }
    }
  })
}
startBot()
