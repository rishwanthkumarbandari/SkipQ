const db = require('./db')

const channel = (process.env.NOTIFY_CHANNEL || 'none').toLowerCase()
const last10 = phone => String(phone).replace(/\D/g, '').slice(-10)

async function sendSms(phone, text) {
  const key = process.env.FAST2SMS_KEY
  if (!key) throw new Error('FAST2SMS_KEY is not set')
  const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: { authorization: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ route: 'q', message: text, numbers: last10(phone) }),
  })
  const j = await res.json().catch(() => ({}))
  if (!res.ok || j.return === false) {
    throw new Error('SMS failed: ' + [].concat(j.message || res.status).join(' '))
  }
}

async function sendWhatsApp(phone, text) {
  const { TWILIO_SID, TWILIO_TOKEN, TWILIO_WHATSAPP_FROM } = process.env
  if (!TWILIO_SID || !TWILIO_TOKEN || !TWILIO_WHATSAPP_FROM) throw new Error('Twilio settings are missing')
  const from = TWILIO_WHATSAPP_FROM.startsWith('whatsapp:') ? TWILIO_WHATSAPP_FROM : 'whatsapp:' + TWILIO_WHATSAPP_FROM
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64') },
    body: new URLSearchParams({ To: `whatsapp:${phone}`, From: from, Body: text }),
  })
  if (!res.ok) {
    const j = await res.json().catch(() => ({}))
    throw new Error(`WhatsApp failed [${j.code || res.status}] ${j.message || ''}`)
  }
}

async function notify(user, title, lines) {
  if (!user) return
  const text = lines.join('\n')

  // Always saved: shows under the bell icon in the app
  db.prepare('INSERT INTO notifications(user_id,title,body,created_at) VALUES(?,?,?,?)')
    .run(user.id, title, text, Date.now())

  if (channel === 'none' || !user.phone) return

  try {
    if (channel === 'sms') {
      await sendSms(user.phone, `SkipQ: ${title}. ${lines.slice(1, 4).join(' ')}`.slice(0, 300))
    } else if (channel === 'whatsapp') {
      await sendWhatsApp(user.phone, `*${title}*\n${text}`)
    } else {
      console.log(`Unknown NOTIFY_CHANNEL "${channel}". Use none, sms or whatsapp.`)
      return
    }
    console.log(`${channel} sent to ${user.phone}: ${title}`)
  } catch (e) {
    console.error('Notify error:', e.message)
  }
}

module.exports = { notify }