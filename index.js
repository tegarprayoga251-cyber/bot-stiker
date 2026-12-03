const makeWASocket = require("@whiskeysockets/baileys").default
const { useMultiFileAuthState } = require("@whiskeysockets/baileys")
const P = require("pino")
const express = require("express")
const app = express()
let qrImg = null

app.get('/', (req,res) => {
  res.send(qrImg ? `<h1>SCAN QR INI</h1><img src="${qrImg}">` : '<h1>BOT ON - KONEK</h1>')
})
app.listen(process.env.PORT || 3000, () => console.log('Web on'))

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('./session')
  const sock = makeWASocket({ auth: state, logger: P({ level: 'silent' }), printQRInTerminal: false })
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
    }
    if(connection === 'close'){
      console.log('Putus, nyoba lagi...')
      start()
    }
  })

  // INI YANG GUE BENERIN - GAK PAKE FILTER TYPE LAGI
  sock.ev.on('messages.upsert', async (chat) => {
    console.log('=== ADA PESAN MASUK RAW ===', JSON.stringify(chat, null, 2))
    
    try {
      const msg = chat.messages[0]
      if(!msg) return
      if(msg.key.fromMe) return

      const text = msg.message?.conversation || msg.message?.extendedTextMessage?.text || msg.message?.imageMessage?.caption || ''
      console.log('TEXT NYA:', text, 'DARI:', msg.key.remoteJid)

      if(!text) return

      // bales semua yang ada kata test/menu/yoga
      if(text.toLowerCase().includes('test') || text.toLowerCase().includes('menu') || text.toLowerCase().includes('yoga')){
        await sock.sendMessage(msg.key.remoteJid, { text: 'AKHIRNYA BALES TOL! Bot hidup!' })
        console.log('SUDAH BALES KE', msg.key.remoteJid)
      }
    } catch(e){
      console.log('ERROR BALES:', e)
    }
  })
}
start()
