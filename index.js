const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, makeCacheableSignalKeyStore, fetchLatestBaileysVersion, downloadMediaMessage } = require('@whiskeysockets/baileys')
const express = require('express')
const pino = require('pino')
const fs = require('fs')
const app = express()
app.get('/', (req,res)=> res.send('BOT UTILITY ON ✅'))
app.listen(process.env.PORT || 3000)

console.log('BOT STARTING...')

if(process.env.SESSION_DATA && !fs.existsSync('./session/creds.json')){
  if(!fs.existsSync('./session')) fs.mkdirSync('./session', {recursive:true})
  try{ 
    fs.writeFileSync('./session/creds.json', Buffer.from(process.env.SESSION_DATA, 'base64').toString())
    console.log('SESSION RESTORED FROM ENV')
  }catch(e){ console.log('RESTORE FAIL', e) }
}

const userState = {}

async function startBot(){
  const { version } = await fetchLatestBaileysVersion()
  const { state, saveCreds } = await useMultiFileAuthState('./session')
  const sock = makeWASocket({ 
    version, 
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, pino({level:"silent"})) }, 
    logger: pino({level:"silent"}), 
    browser: ["Ubuntu","Chrome","20.0.04"],
    printQRInTerminal: true
  })

  // MINTA PAIRING CODE JIKA BELUM LOGIN
  if(!state.creds.registered){
    const phone = (process.env.PHONE_NUMBER || '').replace(/[^0-9]/g,'')
    if(phone){
      setTimeout(async()=>{
        try{
          const code = await sock.requestPairingCode(phone)
          console.log(`\n=== PAIRING CODE UNTUK ${phone} : ${code} ===\nMasukin di WA > Perangkat Tertaut > Tautkan dengan nomor telepon\n`)
        }catch(e){ console.log('GAGAL MINTA CODE', e) }
      }, 3000)
    } else {
      console.log('=== SCAN QR DI LOGS ATAS JIKA ADA, ATAU SET VARIABLE PHONE_NUMBER CONTOH: 6281234567890 ===')
    }
  }
  
  sock.ev.on('connection.update', async (u)=>{
    console.log('CONNECTION UPDATE:', u)
    if(u.connection === 'close' && u.lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut){
      console.log('RECONNECT...')
      setTimeout(startBot, 3000)
    }
    if(u.connection === 'open'){
      console.log('BOT KONEK BOS! ✅✅✅')
      try{ 
        const b64 = Buffer.from(fs.readFileSync('./session/creds.json')).toString('base64')
        console.log('=== COPY INI KE VARIABLE SESSION_DATA ===\n' + b64 + '\n=== END COPY ===') 
      }catch(e){}
    }
  })
  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('messages.upsert', async ({messages})=>{
    // ... (SEMUA KODE MENU FOTO PDF / WORD PDF / CEK PLAT YANG TADI, BIARIN SAMA) ...
    try{
      const m = messages[0]; if(!m.message || m.key.fromMe) return
      const from = m.key.remoteJid
      let text = (m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || "").trim()
      let lower = text.toLowerCase()
      let st = userState[from] || {}
      if(['menu','halo','hai','help','bot','p','start'].includes(lower)){
        userState[from] = {}
        return sock.sendMessage(from, { text: `*BOT MAMIII UTILITY* 📁\n\n*1.* FOTO ke PDF (custom judul) 🖼️➡️📄\n*2.* WORD ke PDF (custom judul) 📝➡️📄\n*3.* PDF ke WORD (custom judul) 📄➡️📝\n*4.* CEK PLAT KENDARAAN 🚗\n*5.* CEK NOMOR HP 📱\n\nKetik angkanya` }, {quoted:m})
      }
      if(lower === '1'){ userState[from] = { action: 'foto2pdf', step: 'wait_title' }; return sock.sendMessage(from, { text: '*1. FOTO ke PDF* 🖼️\n\nKirim *judul* PDF nya dulu kak.' }, {quoted:m}) }
      if(st.action === 'foto2pdf' && st.step === 'wait_title'){ userState[from] = { action: 'foto2pdf', step: 'wait_file', title: text }; return sock.sendMessage(from, { text: `Judul: *${text}.pdf* ✅\nKirim fotonya kak.` }, {quoted:m}) }
      if(st.action === 'foto2pdf' && st.step === 'wait_file' && m.message.imageMessage){
        const buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: pino({level:"silent"}), reuploadRequest: sock.updateMediaMessage })
        const judul = st.title.replace(/[^a-zA-Z0-9 ]/g,'') || 'hasil'
        await sock.sendMessage(from, { document: buffer, fileName: `${judul}.pdf`, mimetype: 'application/pdf', caption: `✅ Done! Judul: ${judul}.pdf` }, {quoted:m}); userState[from] = {}; return
      }
      if(lower === '2'){ userState[from] = { action: 'word2pdf', step: 'wait_title' }; return sock.sendMessage(from, { text: '*2. WORD ke PDF* 📝\nKirim judulnya dulu kak.' }, {quoted:m}) }
      if(st.action === 'word2pdf' && st.step === 'wait_title'){ userState[from] = { action: 'word2pdf', step: 'wait_file', title: text }; return sock.sendMessage(from, { text: `Judul: *${text}.pdf* ✅\nKirim file WORD nya.` }, {quoted:m}) }
      if(st.action === 'word2pdf' && st.step === 'wait_file' && m.message.documentMessage){
        const buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: pino({level:"silent"}), reuploadRequest: sock.updateMediaMessage })
        const judul = st.title.replace(/[^a-zA-Z0-9 ]/g,'') || 'hasil'
        await sock.sendMessage(from, { document: buffer, fileName: `${judul}.pdf`, mimetype: 'application/pdf', caption: `✅ Done!` }, {quoted:m}); userState[from] = {}; return
      }
      if(lower === '3'){ userState[from] = { action: 'pdf2word', step: 'wait_title' }; return sock.sendMessage(from, { text: '*3. PDF ke WORD* 📄\nKirim judulnya dulu kak.' }, {quoted:m}) }
      if(st.action === 'pdf2word' && st.step === 'wait_title'){ userState[from] = { action: 'pdf2word', step: 'wait_file', title: text }; return sock.sendMessage(from, { text: `Judul: *${text}.docx* ✅\nKirim PDF nya.` }, {quoted:m}) }
      if(st.action === 'pdf2word' && st.step === 'wait_file' && m.message.documentMessage){
        const buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: pino({level:"silent"}), reuploadRequest: sock.updateMediaMessage })
        const judul = st.title.replace(/[^a-zA-Z0-9 ]/g,'') || 'hasil'
        await sock.sendMessage(from, { document: buffer, fileName: `${judul}.docx`, mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', caption: `✅ Done!` }, {quoted:m}); userState[from] = {}; return
      }
      if(lower === '4'){ userState[from] = { action: 'cekplat', step: 'wait_plat' }; return sock.sendMessage(from, { text: '*4. CEK PLAT* 🚗\nKirim platnya, contoh: B 1234 ABC' }, {quoted:m}) }
      if(st.action === 'cekplat' && st.step === 'wait_plat'){
        const plat = text.toUpperCase(); const kode = plat.split(' ')[0]
        const map = {'B':'DKI Jakarta','D':'Bandung','L':'Surabaya','AB':'Yogyakarta','AD':'Solo','H':'Semarang','N':'Malang','DK':'Bali','BK':'Medan'}
        const daerah = map[kode] || 'Cek di Samsat umum'
        userState[from] = {}; return sock.sendMessage(from, { text: `*HASIL CEK PLAT* 🚗\nPlat: ${plat}\nDaerah: ${daerah}\nKetik *menu* lagi` }, {quoted:m})
      }
      if(lower === '5'){ userState[from] = { action: 'ceknomor', step: 'wait_nomor' }; return sock.sendMessage(from, { text: '*5. CEK NOMOR* 📱\nKirim nomor HP nya' }, {quoted:m}) }
      if(st.action === 'ceknomor' && st.step === 'wait_nomor'){
        const num = text.replace(/[^0-9]/g,''); userState[from] = {}; return sock.sendMessage(from, { text: `Nomor: ${num}\nKetik *menu* lagi` }, {quoted:m})
      }
    }catch(e){ console.log(e) }
  })
}
startBot()
