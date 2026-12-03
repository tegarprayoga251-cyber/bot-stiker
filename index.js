const makeWASocket = require("@whiskeysockets/baileys").default
const { useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys")
const { Boom } = require("@hapi/boom")
const P = require("pino")
const express = require("express")

const app = express()
app.get('/', (req,res) => res.send('BOT ON'))
app.listen(process.env.PORT || 3000)

async function bot() {
  const { state, saveCreds } = await useMultiFileAuthState('auth')
  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: true,
    logger: P({ level: 'silent' }),
    browser: ['Bot Simple','Chrome','1.0']
  })

  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('connection.update', async (u) => {
    const { connection, lastDisconnect } = u
    if(connection === 'close'){
      console.log('Putus:', lastDisconnect?.error?.message)
      if(lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) bot()
    }
    if(connection === 'open'){
      console.log('BOT KONEK SIAP BALES')
    }
  })

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0]
    if(!m.message) return
    if(m.key.fromMe) return
    const from = m.key.remoteJid
    const text = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || ''
    console.log('PESAN:', text)
    const cmd = text.toLowerCase().trim()

    if(cmd === '.menu' || cmd === 'menu' || cmd === '.ping'){
      await sock.sendMessage(from, { text: '✅ BOT NYALA TOL!\n\nKetik:\n.menu - cek bot\nKirim foto + caption s - jadi stiker' }, { quoted: m })
      return
    }

    if(cmd === 's' || cmd === '.s'){
      try{
        let buffer = null
        if(m.message.imageMessage || m.message.videoMessage){
          buffer = await sock.downloadMediaMessage(m, 'buffer', {})
        }
        const quoted = m.message.extendedTextMessage?.contextInfo?.quotedMessage
        if(quoted?.imageMessage) buffer = await sock.downloadMediaMessage({ message: quoted }, 'buffer', {})
        if(quoted?.videoMessage) buffer = await sock.downloadMediaMessage({ message: quoted }, 'buffer', {})
        if(!buffer){
          await sock.sendMessage(from, { text: 'Kirim foto dengan caption s' }, { quoted: m })
          return
        }
        await sock.sendMessage(from, { sticker: buffer }, { quoted: m })
      }catch(e){
        await sock.sendMessage(from, { text: 'Gagal: ' + e.message }, { quoted: m })
      }
    }
  })
}
bot()
