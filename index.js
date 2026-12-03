const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, makeCacheableSignalKeyStore, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys')
const express = require('express')
const fs = require('fs')
const pino = require('pino')
const app = express()

let status = "BOT STARTING..."
let pairCode = null

app.get('/', async (req,res)=>{
  if(pairCode){
    res.send(`<body style="text-align:center;font-family:sans-serif;padding:30px"><h1>PAIRING CODE LU:</h1><h1 style="font-size:60px;letter-spacing:10px;background:black;color:white;padding:20px;border-radius:20px">${pairCode}</h1><p>1. Buka WA > Linked Devices > Link with phone number<br>2. Masukin code di atas<br>3. Code ganti tiap 30 detik, refresh aja</p><p>Status: ${status}</p></body>`)
  } else {
    res.send(`<body style="text-align:center;padding:40px"><h1>${status}</h1><p>Refresh 5 detik lagi...</p><script>setTimeout(()=>location.reload(),4000)</script></body>`)
  }
})
app.listen(process.env.PORT || 3000)

async function startBot(){
  const { version } = await fetchLatestBaileysVersion()
  const { state, saveCreds } = await useMultiFileAuthState('./session')
  const sock = makeWASocket({
    version,
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, pino({level:"silent"})) },
    logger: pino({level:"silent"}),
    browser: ["Ubuntu","Chrome","20.0.04"]
  })

  if(!sock.authState.creds.registered){
    setTimeout(async ()=>{
      let no = "6281234567890" // GANTI NOMOR WA LU DISINI TANPA + 
      status = "MINTA PAIRING CODE..."
      try{
        let code = await sock.requestPairingCode(no)
        pairCode = code
        status = "CODE SIAP - SCAN DI WEB"
        console.log('PAIRING CODE:', code)
      }catch(e){ console.log('GAGAL MINTA CODE', e) }
    }, 3000)
  }

  sock.ev.on('connection.update', async (u)=>{
    const {connection, lastDisconnect} = u
    if(connection === 'close'){
      const code = lastDisconnect?.error?.output?.statusCode
      console.log('PUTUS CODE:', code)
      if(code !== DisconnectReason.loggedOut) setTimeout(startBot, 3000)
    }
    if(connection === 'open'){
      status = "BOT KONEK SUKSES ✅"
      pairCode = null
      console.log('BOT KONEK SUKSES')
    }
  })
  sock.ev.on('creds.update', saveCreds)
}
startBot()
