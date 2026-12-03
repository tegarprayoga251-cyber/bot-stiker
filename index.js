const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, makeCacheableSignalKeyStore } = require('@whiskeysockets/baileys')
const express = require('express')
const fs = require('fs')
const QRCode = require('qrcode')
const pino = require('pino')
const app = express()

let lastQR = null
let status = "BOT STARTING..."

app.get('/', async (req,res)=>{
  if(lastQR){
    res.send(`<body style="text-align:center;font-family:sans-serif;padding:20px"><h1>SCAN QR INI TOL! ⬇️</h1><img src="${lastQR}" style="width:350px;border:10px solid black;border-radius:20px"><h2>Refresh halaman kalo QR expired (20 detik)</h2><p>Status: ${status}</p></body>`)
  } else {
    res.send(`<body style="text-align:center;font-family:sans-serif;padding:40px"><h1>${status}</h1><p>Tunggu 10 detik terus Refresh...</p><script>setTimeout(()=>location.reload(),5000)</script></body>`)
  }
})
app.listen(process.env.PORT || 3000, ()=> console.log('WEB NYALA'))

async function startBot(){
  try{
    const { state, saveCreds } = await useMultiFileAuthState('./session')
    const sock = makeWASocket({
      auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, pino({level:"silent"})) },
      logger: pino({level:"silent"}),
      printQRInTerminal: false,
      browser: ["Bot Stiker","Chrome","1.0"]
    })

    sock.ev.on('connection.update', async (u)=>{
      const {connection, lastDisconnect, qr} = u
      if(qr){
        status = "QR BARU DAPAT - BURU SCAN!"
        console.log('==== QR BARU DAPAT - CEK WEB RAILWAY ====')
        lastQR = await QRCode.toDataURL(qr)
      }
      if(connection === 'close'){
        const code = lastDisconnect?.error?.output?.statusCode
        console.log('PUTUS CODE:', code, lastDisconnect?.error?.message)
        if(code === DisconnectReason.loggedOut || code === 401){
          console.log('LOGGED OUT - HAPUS SESSION')
          if(fs.existsSync('./session')) fs.rmSync('./session',{recursive:true,force:true})
          lastQR = null
        }
        if(code !== DisconnectReason.loggedOut) setTimeout(startBot, 2000)
        else { status = "LOGGED OUT - REFRESH BUAT QR BARU"; setTimeout(startBot, 2000) }
      }
      if(connection === 'open'){
        status = "BOT UDAH KONEK SUKSES ✅"
        console.log('==== BOT UDAH KONEK SUKSES TOL - GAK PERLU SCAN LAGI ====')
        lastQR = null
      }
    })
    sock.ev.on('creds.update', saveCreds)
  } catch(e){ console.log('ERROR START:', e); setTimeout(startBot, 3000) }
}
startBot()
