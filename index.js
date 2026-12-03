const makeWASocket = require("@whiskeysockets/baileys").default
const { useMultiFileAuthState } = require("@whiskeysockets/baileys")
const P = require("pino")
const express = require("express")
const app = express()
let qrImg = null

app.get('/', (req,res) => {
  res.send(qrImg ? `<h1>SCAN QR DIBAWAH</h1><img src="${qrImg}" width="300">` : '<h1>BOT ON - UDAH KONEK</h1>')
})

app.listen(process.env.PORT || 3000, () => console.log('Web server jalan'))

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('./session')
  const sock = makeWASocket({ 
    auth: state, 
    logger: P({ level: 'silent' }),
    printQRInTerminal: false 
  })
  
  sock.ev.on('creds.update', saveCreds)
  
  sock.ev.on('connection.update', async (u) => {
    const { connection, qr } = u
    if(qr){
      const QRCode = require('qrcode')
      qrImg = await QRCode.toDataURL(qr)
      console.log('QR BARU - BUKA LINK RAILWAY UNTUK SCAN')
    }
    if(connection === 'open'){
      qrImg = null
      console.log('BOT KONEK SIAP BALES - KIRIM TEST SEKARANG')
      console.log('Status: open')
    }
    if(connection === 'close'){
      console.log('Putus, nyoba lagi...')
      setTimeout(start, 3000)
    } else {
      console.log('Status: connecting')
    }
  })

  sock.ev.on('messages.upsert', async (chat) => {
    console.log('=== ADA PESAN MASUK RAW ===')
    console.log(JSON.stringify(chat, null, 2))
    
    try {
      const msg = chat.messages[0]
      if(!msg) return
      if(msg.key.fromMe) return

      const text = msg.message?.conversation || msg.message?.extendedTextMessage?.text || msg.message?.imageMessage?.caption || msg.message?.videoMessage?.caption || ''
      
      console.log('TEXT NYA:', text, 'DARI:', msg.key.remoteJid)

      if(!text) return

      const lower = text.toLowerCase()
      if(lower.includes('test') || lower.includes('menu') || lower.includes('yoga') || lower.includes('ping') || lower.includes('halo')){
        console.log('MAU BALES KE', msg.key.remoteJid)
        await sock.sendMessage(msg.key.remoteJid, { text: 'AKHIRNYA BALES TOL! Bot hidup! Kirim menu buat liat fitur.' })
        console.log('SUDAH BALES')
      }
    } catch(e){
      console.log('ERROR BALES:', e.message)
    }
  })
}

start()
