// Reality-check funnel (phone quick check, Noom-style).
// Start: every Seva Sindhu service you can open with Aadhaar (729 that list documents/eligibility).
// Each answer rules out services whose eligibility you don't meet → the count only goes DOWN.
// "Don't know" never rules anything out. Tags come from the service name + Seva Sindhu eligibility text.

const TAGS = {
  business: /licen[cs]e|\btrade\b|factory|\bshop|establishment|contractor|dealer|industr|vehicle|permit|firm\b|compan(y|ies)|hotel|lodge|cinema|explosive|petroleum|boiler|godown|warehouse/,
  student: /student|studying|scholarship|college|school|hostel|admission|fee reimbursement|examination|marks card/,
  farmer: /farmer|agricultur|raitha|cultivat|crop|horticultur|sericultur|land owner|pahani|irrigation/,
  female: /\b(women|woman|female|girls?|mahila|mother|pregnan|bride)\b/,
  widow: /widow/,
  senior: /senior citizen|60 years|65 years|old age/,
  sc_st: /\b(sc|st|scheduled castes?|scheduled tribes?|sc\/st)\b/,
  bpl: /\bbpl\b|below poverty|antyodaya/,
  disability: /disab|handicap|blind|deaf/,
  army: /ex-?servicem|soldier|armed forces|\bdefence\b/,
}

// tag → does this profile rule it out? (true = ruled out; unknown answers never rule out)
const no = v => v === false
const CUT = {
  business: p => no(p.owns_business),
  student: p => no(p.is_student),
  farmer: p => no(p.is_farmer),
  female: p => p.gender === 'male',
  widow: p => !!p.marital_status && p.marital_status !== 'widow',
  senior: p => p.age != null && p.age !== '' && Number(p.age) < 60,
  sc_st: p => !!p.caste_category && !['SC', 'ST'].includes(p.caste_category),
  bpl: p => ['APL', 'none'].includes(p.ration_card) || (p.monthly_income != null && p.monthly_income !== '' && Number(p.monthly_income) > 10000),
  disability: p => no(p.disability),
  army: p => no(p.ex_serviceman_family),
}

/** Why a group was ruled out – shown on the insight card. */
export const REASON = {
  business: { en: 'licences for shops, factories and businesses', kn: 'ಅಂಗಡಿ, ಕಾರ್ಖಾನೆ, ವ್ಯಾಪಾರದ ಪರವಾನಗಿಗಳು', hi: 'दुकान, कारखाने और व्यापार के लाइसेंस' },
  student: { en: 'scholarships, hostels and exam services', kn: 'ವಿದ್ಯಾರ್ಥಿವೇತನ, ಹಾಸ್ಟೆಲ್, ಪರೀಕ್ಷೆ ಸೇವೆಗಳು', hi: 'छात्रवृत्ति, हॉस्टल और परीक्षा सेवाएँ' },
  farmer: { en: 'farm, crop and land services', kn: 'ಕೃಷಿ, ಬೆಳೆ, ಭೂಮಿ ಸೇವೆಗಳು', hi: 'खेती, फ़सल और ज़मीन की सेवाएँ' },
  female: { en: 'services only for women', kn: 'ಮಹಿಳೆಯರಿಗೆ ಮಾತ್ರ ಇರುವ ಸೇವೆಗಳು', hi: 'सिर्फ़ महिलाओं के लिए सेवाएँ' },
  widow: { en: 'services only for widows', kn: 'ವಿಧವೆಯರಿಗೆ ಮಾತ್ರ ಇರುವ ಸೇವೆಗಳು', hi: 'सिर्फ़ विधवाओं के लिए सेवाएँ' },
  senior: { en: 'services for people over 60', kn: '60 ವರ್ಷ ಮೇಲ್ಪಟ್ಟವರ ಸೇವೆಗಳು', hi: '60 साल से ऊपर वालों की सेवाएँ' },
  sc_st: { en: 'services only for SC/ST', kn: 'SC/ST ಅವರಿಗೆ ಮಾತ್ರ ಇರುವ ಸೇವೆಗಳು', hi: 'सिर्फ़ SC/ST के लिए सेवाएँ' },
  bpl: { en: 'services only for BPL families', kn: 'BPL ಕುಟುಂಬಗಳಿಗೆ ಮಾತ್ರ ಇರುವ ಸೇವೆಗಳು', hi: 'सिर्फ़ BPL परिवारों के लिए सेवाएँ' },
  disability: { en: 'services for people with disability', kn: 'ಅಂಗವಿಕಲರ ಸೇವೆಗಳು', hi: 'दिव्यांगों की सेवाएँ' },
  army: { en: 'services for army families', kn: 'ಸೈನಿಕ ಕುಟುಂಬಗಳ ಸೇವೆಗಳು', hi: 'सैनिक परिवारों की सेवाएँ' },
}

/** Extra yes/no questions asked first on the phone – they cut the most services. */
export const FUNNEL_QUESTIONS = [
  {
    field: 'owns_business', type: 'yesno', icon: '🏪',
    q: { en: 'Do you run a shop, business or factory?', kn: 'ನೀವು ಅಂಗಡಿ, ವ್ಯಾಪಾರ ಅಥವಾ ಕಾರ್ಖಾನೆ ನಡೆಸುತ್ತೀರಾ?', hi: 'क्या आप दुकान, व्यापार या कारखाना चलाते हैं?' },
    help: { en: 'Many Seva Sindhu services are licences for businesses.', kn: 'ಸೇವಾ ಸಿಂಧುವಿನ ಹಲವು ಸೇವೆಗಳು ವ್ಯಾಪಾರದ ಪರವಾನಗಿಗಳು.', hi: 'सेवा सिंधु की कई सेवाएँ व्यापार के लाइसेंस हैं।' },
  },
  { field: 'is_student' },   // definition comes from questions.js
  {
    field: 'is_farmer', type: 'yesno', icon: '🌾',
    q: { en: 'Does your family farm or own farm land?', kn: 'ನಿಮ್ಮ ಕುಟುಂಬ ಕೃಷಿ ಮಾಡುತ್ತದೆಯೇ ಅಥವಾ ಕೃಷಿ ಭೂಮಿ ಇದೆಯೇ?', hi: 'क्या आपका परिवार खेती करता है या खेती की ज़मीन है?' },
    help: { en: 'Farm and land services are only for farming families.', kn: 'ಕೃಷಿ ಮತ್ತು ಭೂಮಿ ಸೇವೆಗಳು ಕೃಷಿ ಕುಟುಂಬಗಳಿಗೆ ಮಾತ್ರ.', hi: 'खेती और ज़मीन की सेवाएँ सिर्फ़ किसान परिवारों के लिए हैं।' },
  },
]
export const FUNNEL_FIELDS = FUNNEL_QUESTIONS.map(q => q.field)

// ---- data: services_docs.json, tagged once
let cache = null, promise = null
export function loadServices() {
  if (cache) return Promise.resolve(cache)
  if (!promise) {
    promise = fetch('/data/services_docs.json')
      .then(r => { if (!r.ok) throw new Error('services ' + r.status); return r.json() })
      .then(list => (cache = (Array.isArray(list) ? list : []).map(s => {
        const text = `${s.name || ''} ${s.eligibility || ''}`.toLowerCase()
        return { id: s.id, name: s.name, tags: Object.keys(TAGS).filter(k => TAGS[k].test(text)) }
      })))
      .catch(e => { promise = null; throw e })
  }
  return promise
}
export const servicesCached = () => cache

/** { total, open, cut: {tag: n} } – how many services are still open to this profile. */
export function funnel(services, profile) {
  const p = profile || {}
  const cutNow = Object.keys(CUT).filter(k => CUT[k](p))
  const cut = {}
  let open = 0
  for (const s of services || []) {
    const by = s.tags.find(t => cutNow.includes(t))
    if (by) cut[by] = (cut[by] || 0) + 1
    else open++
  }
  return { total: (services || []).length, open, cut }
}

/** Biggest reason between two funnel results → { tag, n } (null if nothing new was cut). */
export function biggestCut(before, after) {
  let best = null
  for (const [tag, n] of Object.entries(after?.cut || {})) {
    const d = n - (before?.cut?.[tag] || 0)
    if (d > 0 && (!best || d > best.n)) best = { tag, n: d }
  }
  return best
}
