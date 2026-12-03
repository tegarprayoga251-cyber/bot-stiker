const fs = require('fs')
// HAPUS SESSION LAMA OTOMATIS BIAR GAK NYANGKUT 6250
if(fs.existsSync('./session')){
  try{ fs.rmSync('./session', {recursive:true, force:true}); console.log('OLD SESSION DELETED') }catch(e){}
}

const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, makeCacheableSignalKeyStore, fetchLatestBaileysVersion, downloadMediaMessage } = require('@whiskeysockets/baileys')
const express = require('express')
const pino = require('pino')
const app = express()
app.get('/', (req,res)=> res.send('BOT UTILITY ON ✅ - 6285139276591'))
app.listen(process.env.PORT || 3000)

const MY_NUMBER = process.env.BOT_NUMBER || process.env.PAIRING_NUMBER || '6285139276591'
console.log('BOT STARTING FOR', MY_NUMBER)

const userState = {}
async function startBot(){
  const { version } = await fetchLatestBaileysVersion()
  const { state, saveCreds } = await useMultiFileAuthState('./session')
  const sock = makeWASocket({ version, auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, pino({level:"silent"})) }, logger: pino({level:"silent"}), browser: ["Ubuntu","Chrome","20.0.04"] })
  if(!state.creds.registered){
    setTimeout(async()=>{
      try{
        const code = await sock.requestPairingCode(MY_NUMBER)
        console.log(`\n\n====================\nPAIRING CODE UNTUK ${MY_NUMBER}\nCODE: ${code}\n====================\n\n`)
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
    }catch(e){ console.log(e) }
  })
}
startBot()
