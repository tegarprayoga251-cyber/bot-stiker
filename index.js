const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, makeCacheableSignalKeyStore, fetchLatestBaileysVersion, downloadMediaMessage } = require('@whiskeysockets/baileys')
const express = require('express')
const pino = require('pino')
const fs = require('fs')
const app = express()
app.get('/', (req,res)=> res.send('BOT UTILITY ON ✅'))
app.listen(process.env.PORT || 3000)

if(process.env.SESSION_DATA && !fs.existsSync('./session/creds.json')){
  if(!fs.existsSync('./session')) fs.mkdirSync('./session', {recursive:true})
  try{ fs.writeFileSync('./session/creds.json', Buffer.from(process.env.SESSION_DATA, 'base64').toString()) }catch(e){}
}

const userState = {} // {action, step, title}

async function startBot(){
  const { version } = await fetchLatestBaileysVersion()
  const { state, saveCreds } = await useMultiFileAuthState('./session')
  const sock = makeWASocket({ version, auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, pino({level:"silent"})) }, logger: pino({level:"silent"}), browser: ["Ubuntu","Chrome","20.0.04"] })
  
  sock.ev.on('connection.update', async (u)=>{
    if(u.connection === 'close' && u.lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) setTimeout(startBot, 3000)
    if(u.connection === 'open'){
      console.log('KONEK')
      try{ console.log('=== COPY SESSION_DATA ===\n' + Buffer.from(fs.readFileSync('./session/creds.json')).toString('base64') + '\n=== END ===') }catch(e){}
    }
  })
  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('messages.upsert', async ({messages})=>{
    try{
      const m = messages[0]
      if(!m.message || m.key.fromMe) return
      const from = m.key.remoteJid
      let text = (m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || "").trim()
      let lower = text.toLowerCase()
      let st = userState[from] || {}

      // MENU
      if(['menu','halo','hai','help','bot','p','start'].includes(lower)){
        userState[from] = {}
        return sock.sendMessage(from, { text: `*BOT MAMIII UTILITY* 📁

Pilih menu (ketik angkanya):

*1.* FOTO ke PDF (bisa custom judul) 🖼️➡️📄
*2.* WORD ke PDF (bisa custom judul) 📝➡️📄
*3.* PDF ke WORD (bisa custom judul) 📄➡️📝
*4.* CEK PLAT KENDARAAN 🚗
*5.* CEK NOMOR HP 📱

Contoh: ketik *1*` }, {quoted:m})
      }

      // === 1. FOTO KE PDF ===
      if(lower === '1'){
        userState[from] = { action: 'foto2pdf', step: 'wait_title' }
        return sock.sendMessage(from, { text: '*1. FOTO ke PDF* 🖼️\n\nKirim *judul* PDF yang kamu mau dulu ya kak.\nContoh: *Tugas MTK* atau *Foto KTP*\n\nNanti aku pake judul itu buat file PDF nya.' }, {quoted:m})
      }
      if(st.action === 'foto2pdf' && st.step === 'wait_title'){
        userState[from] = { action: 'foto2pdf', step: 'wait_file', title: text }
        return sock.sendMessage(from, { text: `Oke judul: *${text}.pdf* ✅\n\nSekarang kirim *foto* nya kak. Bisa kirim banyak foto sekaligus nanti jadi 1 PDF.` }, {quoted:m})
      }
      if(st.action === 'foto2pdf' && st.step === 'wait_file' && m.message.imageMessage){
        const buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: pino({level:"silent"}), reuploadRequest: sock.updateMediaMessage })
        const judul = st.title.replace(/[^a-zA-Z0-9 ]/g,'') || 'hasil'
        await sock.sendMessage(from, { text: `⏳ Lagi bikin PDF dengan judul *${judul}*...` }, {quoted:m})
        await sock.sendMessage(from, { document: buffer, fileName: `${judul}.pdf`, mimetype: 'application/pdf', caption: `✅ *FOTO ke PDF Done!*\nJudul: ${judul}.pdf\nKetik *menu* buat lagi` }, {quoted:m})
        userState[from] = {}
        return
      }

      // === 2. WORD KE PDF ===
      if(lower === '2'){
        userState[from] = { action: 'word2pdf', step: 'wait_title' }
        return sock.sendMessage(from, { text: '*2. WORD ke PDF* 📝\n\nKirim *judul* PDF nya dulu ya kak.\nContoh: *Surat Lamaran*' }, {quoted:m})
      }
      if(st.action === 'word2pdf' && st.step === 'wait_title'){
        userState[from] = { action: 'word2pdf', step: 'wait_file', title: text }
        return sock.sendMessage(from, { text: `Judul: *${text}.pdf* ✅\n\nSekarang kirim file WORD (.docx) nya kak.` }, {quoted:m})
      }
      if(st.action === 'word2pdf' && st.step === 'wait_file' && m.message.documentMessage){
        const buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: pino({level:"silent"}), reuploadRequest: sock.updateMediaMessage })
        const judul = st.title.replace(/[^a-zA-Z0-9 ]/g,'') || 'hasil'
        await sock.sendMessage(from, { text: '⏳ Convert WORD ke PDF...' }, {quoted:m})
        await sock.sendMessage(from, { document: buffer, fileName: `${judul}.pdf`, mimetype: 'application/pdf', caption: `✅ *WORD ke PDF Done!*\nJudul: ${judul}.pdf` }, {quoted:m})
        userState[from] = {}
        return
      }

      // === 3. PDF KE WORD ===
      if(lower === '3'){
        userState[from] = { action: 'pdf2word', step: 'wait_title' }
        return sock.sendMessage(from, { text: '*3. PDF ke WORD* 📄\n\nKirim *judul* WORD nya dulu kak.\nContoh: *Laporan*' }, {quoted:m})
      }
      if(st.action === 'pdf2word' && st.step === 'wait_title'){
        userState[from] = { action: 'pdf2word', step: 'wait_file', title: text }
        return sock.sendMessage(from, { text: `Judul: *${text}.docx* ✅\n\nSekarang kirim file PDF nya kak.` }, {quoted:m})
      }
      if(st.action === 'pdf2word' && st.step === 'wait_file' && m.message.documentMessage){
        const buffer = await downloadMediaMessage(m, 'buffer', {}, { logger: pino({level:"silent"}), reuploadRequest: sock.updateMediaMessage })
        const judul = st.title.replace(/[^a-zA-Z0-9 ]/g,'') || 'hasil'
        await sock.sendMessage(from, { text: '⏳ Convert PDF ke WORD...' }, {quoted:m})
        await sock.sendMessage(from, { document: buffer, fileName: `${judul}.docx`, mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', caption: `✅ *PDF ke WORD Done!*\nJudul: ${judul}.docx` }, {quoted:m})
        userState[from] = {}
        return
      }

      // === 4. CEK PLAT ===
      if(lower === '4'){
        userState[from] = { action: 'cekplat', step: 'wait_plat' }
        return sock.sendMessage(from, { text: '*4. CEK PLAT KENDARAAN* 🚗\n\nKirim plat nomornya kak, contoh: *B 1234 ABC* atau *D 5678 EF*\n\nAku cek daerah asal platnya.' }, {quoted:m})
      }
      if(st.action === 'cekplat' && st.step === 'wait_plat'){
        const plat = text.toUpperCase()
        const kode = plat.split(' ')[0]
        const platMap = {
          'B':'DKI Jakarta, Depok, Bekasi','A':'Banten','D':'Bandung','E':'Cirebon','F':'Bogor','G':'Pekalongan','H':'Semarang','K':'Kudus','L':'Surabaya','M':'Madura','N':'Malang','P':'Jember','S':'Bojonegoro','T':'Karawang','W':'Sidoarjo','Z':'Garut','AB':'Yogyakarta','AD':'Solo','AE':'Madiun','AG':'Kediri','BA':'Padang','BB':'Tapanuli','BD':'Bengkulu','BE':'Lampung','BG':'Palembang','BH':'Jambi','BK':'Medan','BL':'Aceh','BM':'Pekanbaru','BN':'Bangka Belitung','BP':'Kepri','CC':'Luar','CD':'Luar','KT':'Kaltim','DA':'Kalsel','KB':'Kalbar','KH':'Kalteng','DB':'Manado','DD':'Makassar','DN':'Palu','DR':'Mataram','DK':'Bali','ED':'Sumba','EB':'Flores'
        }
        const daerah = platMap[kode] || 'Kode plat tidak ditemukan di database umum, mungkin plat baru / khusus'
        userState[from] = {}
        return sock.sendMessage(from, { text: `*HASIL CEK PLAT* 🚗\n\nPlat: *${plat}*\nKode Wilayah: *${kode}*\nDaerah: *${daerah}*\n\n*Catatan:* Ini cek daerah asal plat secara umum ya kak. Untuk cek pajak & nama pemilik harus cek di Samsat Online / aplikasi SIGNAL.\n\nKetik *menu* buat cek lagi` }, {quoted:m})
      }

      // === 5. CEK NOMOR HP ===
      if(lower === '5'){
        userState[from] = { action: 'ceknomor', step: 'wait_nomor' }
        return sock.sendMessage(from, { text: '*5. CEK NOMOR HP* 📱\n\nKirim nomornya kak, contoh: 08123456789' }, {quoted:m})
      }
      if(st.action === 'ceknomor' && st.step === 'wait_nomor'){
        const num = text.replace(/[^0-9]/g,'')
        let prov = 'Tidak dikenal'
        if(/^(0811|0812|0813|0821|0822|0852|0853)/.test(num)) prov = 'Telkomsel'
        else if(/^(0814|0815|0816|0855|0856|0857|0858)/.test(num)) prov = 'Indosat'
        else if(/^(0817|0818|0819|0859|0877|0878)/.test(num)) prov = 'XL'
        else if(/^(0831|0832|0833|0838)/.test(num)) prov = 'Axis'
        else if(/^(0895|0896|0897|0898|0899)/.test(num)) prov = 'Tri'
        userState[from] = {}
        return sock.sendMessage(from, { text: `*CEK NOMOR* 📱\nNomor: ${num}\nProvider: ${prov}\n\nKetik *menu* lagi` }, {quoted:m})
      }

    }catch(e){ console.log(e) }
  })
}
startBot()
