import { useNavigate } from 'react-router-dom'
import { api } from './api'
import { useAuth } from './auth'
import {
  R, CATN, parse, parseAdmin, detectLang, listen, speechSupported, getLang, setLang, getMode,
} from './voice'

const KNOWN_ENTITIES = [
  { keywords: ['apollo', 'अपोलो', 'అపోలో'], match: 'Apollo' },
  { keywords: ['care', 'केयर', 'కేర్'], match: 'Care Hospitals' },
  { keywords: ['yashoda', 'यशोदा', 'యశోద'], match: 'Yashoda' },
  { keywords: ['kims', 'किम्स', 'కిమ్స్'], match: 'KIMS' },
  { keywords: ['aig', 'asian institute', 'एआईजी'], match: 'AIG' },
  { keywords: ['continental', 'कॉन्टिनेंटल'], match: 'Continental' },
  { keywords: ['rainbow', 'चिल्ड्रन', 'రెయిన్‌బో'], match: 'Rainbow' },
  { keywords: ['sbi', 'state bank', 'एसबीआई', 'స్టేట్ బ్యాంక్'], match: 'State Bank of India' },
  { keywords: ['hdfc', 'एचडीएफसी', 'హెచ్‌డీఎఫ్‌సీ'], match: 'HDFC' },
  { keywords: ['icici', 'आईसीआईसीआई', 'ఐసీఐసీఐ'], match: 'ICICI' },
  { keywords: ['axis', 'एक्सिस', 'యాక్సిస్'], match: 'Axis' },
  { keywords: ['pnb', 'punjab national', 'पीएनबी'], match: 'Punjab National' },
  { keywords: ['canara', 'केनरा', 'కెనరా'], match: 'Canara' },
  { keywords: ['kotak', 'कोटक', 'కోటక్'], match: 'Kotak' },
  { keywords: ['passport', 'पासपोर्ट', 'పాస్‌పోర్ట్'], match: 'Passport' },
  { keywords: ['rto', 'driving licence', 'आरटीओ', 'ఆర్టీవో'], match: 'Regional Transport' },
  { keywords: ['aadhaar', 'uidai', 'आधार', 'ఆధార్'], match: 'Aadhaar' },
  { keywords: ['ghmc', 'citizen', 'जीएचएमसी', 'జీహెచ్‌ఎంసీ'], match: 'GHMC' },
  { keywords: ['electricity', 'power', 'tsspdcl', 'बिजली', 'విద్యుత్'], match: 'TSSPDCL' },
  { keywords: ['water', 'hmws', 'जल', 'నీటి'], match: 'Water Supply' },
  { keywords: ['osmania', 'उस्मानिया', 'ఉస్మానియా'], match: 'Osmania' },
  { keywords: ['jntu', 'जेएनटीयू', 'జేఎన్‌టీయూ'], match: 'JNTU' },
  { keywords: ['cbit', 'सीबीआईटी'], match: 'CBIT' },
  { keywords: ['bits', 'pilani', 'बिट्स'], match: 'BITS' },
  { keywords: ['airtel', 'एयरटेल', 'ఎయిర్‌టెల్'], match: 'Airtel' },
  { keywords: ['jio', 'जियो', 'జియో'], match: 'Jio' },
  { keywords: ['apple', 'एप्पल', 'యాపిల్'], match: 'Apple' },
]

// Waits for a yes/no before anything is booked or cancelled (shared by all mic buttons)
let pending = null
const YES = /^(yes|yeah|ok|okay|sure|confirm|haan|ha|avunu|sare|हाँ|हां|అవును|సరే)\b/
const NO = /^(no|nope|stop|nahi|vaddu|kaadu|नहीं|వద్దు|కాదు)(?=\s|$|[.!])/
const T = {
  en: { ask: n => `Book a token at ${n}? Say yes or no.`, askCancel: 'Cancel your token? Say yes or no.', which: n => `Which one? Say book, then the name: ${n}.`, kept: 'Okay, nothing changed.', booked: (l, n) => `Token ${l} booked at ${n}.` },
  hi: { ask: n => `${n} में टोकन बुक करूँ? हाँ या नहीं बोलें।`, askCancel: 'क्या टोकन रद्द करूँ? हाँ या नहीं बोलें।', which: n => `कौन सा केंद्र? “बुक” के साथ नाम बोलें: ${n}`, kept: 'ठीक है, कुछ नहीं बदला।', booked: (l, n) => `${n} में टोकन ${l} बुक हो गया।` },
  te: { ask: n => `${n}లో టోకెన్ బుక్ చేయాలా? అవును లేదా వద్దు అనండి.`, askCancel: 'మీ టోకెన్ రద్దు చేయాలా? అవును లేదా వద్దు అనండి.', which: n => `ఏ కేంద్రం? “బుక్” తో పేరు చెప్పండి: ${n}`, kept: 'సరే, ఏమీ మారలేదు.', booked: (l, n) => `${n}లో టోకెన్ ${l} బుక్ అయింది.` },
}
const GENERIC = new Set('book token get take the for and hospital hospitals bank banks branch centre center office phase road colony kphb kukatpally hyderabad service services meeseva directions direction fee fees charges documents document required what show need'.split(' '))
const clean = s => s.toLowerCase().replace(/mee ?s[ea]va/g, 'meeseva').replace(/\bs b i\b/g, 'sbi').replace(/fifth/g, '5th').replace(/sixth/g, '6th').replace(/seventh/g, '7th').replace(/ninth/g, '9th')

// Returns every service that matches the spoken name equally well
function matches(services, lower) {
  let text = clean(lower)
  for (const e of KNOWN_ENTITIES) if (e.keywords.some(k => text.includes(k))) text += ' ' + (e.match === 'State Bank of India' ? 'sbi' : e.match.toLowerCase())
  const said = new Set(text.split(/[^a-z0-9]+/).filter(Boolean))
  if (text.includes('meeseva')) said.add('mee-seva')
  const scored = services.map(s => {
    const name = clean(s.name).replace(/meeseva/g, 'mee-seva')
    const words = name.split(/[^a-z0-9-]+/).filter(w => w.length > 1)
    return [s, words.reduce((n, w) => n + (said.has(w) ? (['state', 'of', 'india'].includes(w) ? 0 : GENERIC.has(w) ? 0.1 : 1) : 0), 0)]
  }).filter(x => x[1] >= 0.2)
  const top = Math.max(0, ...scored.map(x => x[1]))
  return scored.filter(x => x[1] === top).map(x => x[0])
}

export function useCommands() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const admin = user?.role === 'admin'

  // Executes customer command directly without asking for confirmation, autodetecting language
  async function run(text, { voice = false } = {}) {
    // 1. Autodetect language on the fly based on customer spoken words
    const lang = detectLang(text)
    setLang(lang)
    const L = R[lang]
    const done = reply => ({ ok: true, reply, lang })
    const fail = (reply, unknown = false) => ({ ok: false, unknown, reply, lang })
    const said = text.toLowerCase().trim()

    try {
      if (admin) {
        const p = parseAdmin(text)
        if (p.intent === 'count') {
          const d = await api('/admin/overview')
          return done(L.adminWaiting(d.kpis.waiting))
        }
        if (p.intent === 'go') {
          navigate(p.route)
          return done(L.adminGo(p.name))
        }
        return fail(L.adminHelp, voice)
      }

      const lower = said
      if (pending) {
        const act = pending
        pending = null
        if (Date.now() < act.until) {
          if (YES.test(said)) return await act.run()
          if (NO.test(said)) return done(T[lang].kept)
        }
      }
      const ask = (question, action) => {
        pending = { run: action, until: Date.now() + 60000 }
        return done(question)
      }
      const p = parse(text)

      // Directions, fees and documents for one clearly named centre
      const info = /direction|route|how to (go|reach)/.test(lower) ? 'map' : /\bfees?\b|charges/.test(lower) ? 'fee' : /document/.test(lower) ? 'docs' : null
      if (info) {
        const { services } = await api('/services')
        const found = matches(services, lower)
        if (found.length !== 1) { navigate('/book'); return fail(T[lang].which(found.slice(0, 4).map(s => s.name).join(', '))) }
        const s = found[0]
        navigate(`/book?q=${encodeURIComponent(s.name)}`)
        if (info === 'map') {
          window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name}, ${s.location}`)}`, '_blank')
          return done(`${s.name}: ${s.location}`)
        }
        if (info === 'fee') return done(s.fee_info || `No fee is listed for ${s.name}.`)
        let docs = s.docs_required || []
        if (typeof docs === 'string') { try { docs = JSON.parse(docs) } catch { docs = [docs] } }
        return done(docs.length ? `${s.name}: ${docs.join(', ')}` : `No documents are listed for ${s.name}.`)
      }

      // Direct Status Check
      if (p.intent === 'status') {
        const { active } = await api('/tokens/me')
        if (!active) return done(L.noToken)
        navigate('/token')
        return done(L.status(active))
      }

      // Direct Cancellation (no confirmation asked)
      if (p.intent === 'cancel') {
        const { active } = await api('/tokens/me')
        if (!active) return done(L.noToken)
        if (active.status !== 'waiting') return fail(L.cantCancel)
        return ask(T[lang].askCancel, async () => {
          await api(`/tokens/${active.id}/cancel`, { method: 'POST' })
          navigate('/token')
          return done(L.cancelled)
        })
      }

      // Booking: one clear match, then confirmation. Never guesses a centre.
      if (p.intent === 'book') {
        const { services } = await api('/services')
        const found = matches(services, lower)
        if (found.length !== 1) {
          navigate(p.cat ? `/book?cat=${p.cat}` : '/book')
          const pool = found.length ? found : services.filter(x => x.category === p.cat)
          return fail(T[lang].which(pool.slice(0, 4).map(x => x.name).join(', ')))
        }
        const target = found[0]
        return ask(T[lang].ask(target.name), async () => {
          const d = await api('/tokens', { method: 'POST', body: { serviceId: target.id } })
          if (d.whatsappUrl) {
            try { window.open(d.whatsappUrl, '_blank') } catch { /* popup blocked */ }
          }
          navigate('/token?booked=1')
          return done(T[lang].booked(d.token.label, target.name))
        })
      }

      if (p.intent === 'history') { navigate('/history'); return done(L.history) }
      if (p.intent === 'home') { navigate('/'); return done(L.home) }
      if (p.intent === 'help') { navigate('/p/contact'); return done(L.help) }
      if (p.intent === 'rate') { navigate('/history'); return done(L.rate) }

      if (p.intent === 'browse') {
        navigate(`/book?cat=${p.cat}`)
        return done(L.browse(CATN[lang][p.cat]))
      }

      if (p.intent === 'wait') {
        const { services } = await api('/services')
        const s = services.find(x => x.category === p.cat) || services[0]
        navigate(`/book?cat=${p.cat}`)
        return done(L.wait(s.name, s.waiting, s.etaMinutes))
      }

      if (p.intent === 'best') {
        const { services } = await api('/services')
        const pool = services.filter(s => (!p.cat || s.category === p.cat) && s.rating)
        if (!pool.length) return done(L.noRatings)
        pool.sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount)
        navigate(`/book?q=${encodeURIComponent(pool[0].name)}`)
        return done(L.best(pool[0].name, pool[0].rating))
      }

      // Plain search
      navigate(`/book?q=${encodeURIComponent(p.q || text)}`)
      return done(L.searching(p.q || text))
    } catch (e) {
      return fail(e.message)
    }
  }

  // Listens and routes directly through run
  function hear({ onStatus, onHeard, onDone }) {
    if (!speechSupported()) {
      setTimeout(() => onDone?.({ ok: false, lang: 'en', reply: R.en.unsupported }), 0)
      return () => {}
    }
    const currentLang = getLang()
    let stopped = false
    let rec = null
    let settled = false

    onStatus?.({ state: 'listening', lang: currentLang })
    rec = listen(currentLang, {
      onResult: async text => {
        settled = true
        if (stopped) return
        onHeard?.(text)
        const r = await run(text, { voice: true })
        if (stopped) return
        onDone?.(r)
      },
      onError: c => {
        if (settled || stopped) return
        settled = true
        onDone?.({ ok: false, lang: currentLang, reply: R[currentLang][c === 'not-allowed' ? 'mic' : 'noSpeech'] })
      },
      onEnd: () => {
        if (settled || stopped) return
        settled = true
        onDone?.({ ok: false, lang: currentLang, reply: R[currentLang].noSpeech })
      },
    })

    return () => {
      stopped = true
      try { rec?.abort() } catch { /* ignore */ }
    }
  }

  return { run, hear }
}