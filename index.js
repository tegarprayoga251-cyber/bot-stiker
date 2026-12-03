const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys")
const P = require("pino")
const express = require("express")
const app = express()

let qrImage = null
let botStatus = 'Mulai bot...'

app.get('/', (req, res) => {
  if (qrImage) {
    res.send(`
      <html><body style="text-align:center;font-family:sans-serif;padding:20px">
      <h1>SCAN QR - PAKAI NOMOR UTAMA</h1>
      <img src="${qrImage}" width="320" style="border:10px solid #000">
      <h3>${botStatus}</h3>
      <p>Refresh otomatis 5 detik</p>
      <script>setTimeout(()=>location.reload(),5000)</script>
      </body></html>
    `)
  } else {
    res.send(`<h1 style="text-align:center">${botStatus}</h1>`)
  }
})
app.listen(process.env.PORT || 3000, () => console.log('Web on'))

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('./session')
  const sock = makeWASocket({
    auth: state,
    logger: P({ level: 'silent' }),
    browser: ['Chrome', 'Windows', '10'],
    syncFullHistory: false
  })

  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update
    if (qr) {
      const QRCode = require('qrcode')
      qrImage = await QRCode.toDataURL(qr)
      botStatus = 'QR SIAP - SCAN SEKARANG'
      console.log('QR SIAP DI WEB')
    }
    if (connection === 'open') {
      qrImage = null
      botStatus = 'BOT KONEK ✅ KIRIM .menu DARI NOMOR 2'
      console.log('BOT KONEK SIAP BALES ✅')
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      console.log('KONEKSI PUTUS CODE:', code)
      botStatus = 'Putus ' + code + ' - restart...'
      if (code !== DisconnectReason.loggedOut) {
        setTimeout(startBot, 3000)
      } else {
        botStatus = 'LOGOUT - HAPUS FOLDER SESSION DAN SCAN LAGI'
        qrImage = null
      }
    }
  })

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return
    const m = messages[0]
    if (!m || !m.message) return
    if (m.key.remoteJid === 'status@broadcast') return
    if (m.key.fromMe) return

    const from = m.key.remoteJid
    const body = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || ''
    
    console.log(`PESAN DARI ${from}: ${body}`)
    const cmd = body.toLowerCase().trim()

    try {
      if (cmd === '.menu' || cmd === 'menu' || cmd === 'ping' || cmd === '.ping' || cmd === 'test') {
        await sock.sendMessage(from, { text: `✅ BOT AKTIF BOS!

Ketik:
• .menu - cek bot
• Kirim foto + caption s - jadi stiker
• Reply foto ketik s - jadi stiker` })
        console.log('Sukses bales menu')
        return
      }

      if (cmd === 's' || cmd === '.s') {
        let buffer = null
        // cek apakah ada gambar di pesan itu sendiri
        if (m.message.imageMessage) {
          buffer = await sock.downloadMediaMessage(m, 'buffer', {})
        }
        // cek apakah reply gambar
        const quoted = m.message.extendedTextMessage?.contextInfo?.quotedMessage
        if (quoted?.imageMessage) {
          buffer = await sock.downloadMediaMessage({ message: quoted }, 'buffer', {})
        }
        if (!buffer) {
          await sock.sendMessage(from, { text: 'Kirim foto dengan caption s, atau reply foto orang dengan s' })
          return
        }
        await sock.sendMessage(from, { sticker: buffer })
        console.log('Sukses kirim stiker')
      }
    } catch (err) {
      console.log('GAGAL BALES:', err.message)
      await sock.sendMessage(from, { text: 'Error: ' + err.message })
    }
  })
}

startBot()
