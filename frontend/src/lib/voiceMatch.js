// On-device matching of a spoken answer to the current question (instant, works offline).
// Handles Kannada script, romanised Kannada ("houdu", "illa"), English and Hindi.
// Returns { value } | { dontKnow: true } | null (no match → ask the AI).

const norm = s => String(s || '').toLowerCase().replace(/[.!?,।"“”'’]+/g, ' ').replace(/\s+/g, ' ').trim()
const has = (text, words) => words.some(w => (/^[a-z ]+$/.test(w) ? new RegExp(`(^|\\s)${w}(\\s|$)`).test(text) : text.includes(w)))

const DONT_KNOW = ['ಗೊತ್ತಿಲ್ಲ', 'ಗೊತ್ತಿಲ', 'ಗೊತ್ತು ಇಲ್ಲ', 'gottilla', 'gotilla', 'gottila', "don't know", 'don t know', 'dont know', 'do not know', 'not sure',
  'no idea', 'पता नहीं', 'मालूम नहीं', 'नहीं पता', 'pata nahi', 'maloom nahi']
const YES = ['ಹೌದು', 'ಹೌದ', 'ಹೂಂ', 'ಹೂ', 'ಇದೆ', 'ಇದ್ದಾರೆ', 'ಇದ್ದಾರ', 'ಸರಿ', 'houdu', 'haudu', 'howdu', 'hawdu', 'how do', 'hoon', 'hu',
  'yes', 'yeah', 'yep', 'yup', 'ya', 'sure', 'correct', 'right', 'हाँ', 'हां', 'हा', 'जी', 'है', 'haan', 'han', 'haa', 'ji']
const NO = ['ಇಲ್ಲ', 'ಇಲ್ಲಾ', 'ಇಲ್ಲಿ', 'ಬೇಡ', 'ಇಲ', 'illa', 'illaa', 'ila', 'ella', 'no', 'nope', 'nah', 'not', 'never',
  'नहीं', 'नही', 'ना', 'nahi', 'nahin', 'na']

// extra spoken words per option value (labels from questions.js are matched too)
const SYN = {
  female: ['ಹೆಣ್ಣು', 'ಮಹಿಳೆ', 'ಹೆಂಗಸು', 'hennu', 'woman', 'lady', 'female', 'girl', 'महिला', 'औरत', 'स्त्री', 'aurat'],
  male: ['ಗಂಡು', 'ಪುರುಷ', 'ಗಂಡಸು', 'gandu', 'man', 'male', 'gent', 'boy', 'पुरुष', 'आदमी', 'mard'],
  other: ['ಇತರೆ', 'other', 'transgender', 'अन्य'],
  widow: ['ವಿಧವೆ', 'ತೀರಿ', 'ಸತ್ತ', 'ಸತ್ತು', 'ಮರಣ', 'widow', 'died', 'dead', 'passed', 'expired', 'विधवा', 'गुज़र', 'गुजर', 'मर', 'नहीं रहे'],
  single: ['ಮದುವೆ ಆಗಿಲ್ಲ', 'ಮದುವೆಯಾಗಿಲ್ಲ', 'ಅವಿವಾಹಿತ', 'not married', 'unmarried', 'single', 'never married', 'शादी नहीं', 'अविवाहित', 'कुंवारा', 'कुंवारी'],
  divorced: ['ವಿಚ್ಛೇದನ', 'divorce', 'तलाक'],
  separated: ['ಬೇರೆ', 'separated', 'apart', 'अलग'],
  married: ['ಮದುವೆ ಆಗಿದೆ', 'ಮದುವೆಯಾಗಿದೆ', 'ವಿವಾಹಿತ', 'married', 'शादीशुदा', 'विवाहित', 'शादी हो'],
  BPL: ['ಬಿಪಿಎಲ್', 'bpl', 'b p l', 'below poverty', 'ಹಳದಿ', 'बीपीएल'],
  AAY: ['ಅಂತ್ಯೋದಯ', 'antyodaya', 'anthyodaya', 'aay', 'अंत्योदय'],
  APL: ['ಎಪಿಎಲ್', 'apl', 'a p l', 'above poverty', 'एपीएल'],
  none: ['ಕಾರ್ಡ್ ಇಲ್ಲ', 'no card', 'none', 'कार्ड नहीं'],
  SC: ['ಪರಿಶಿಷ್ಟ ಜಾತಿ', 'scheduled caste', 'sc', 'एससी', 'अनुसूचित जाति'],
  ST: ['ಪರಿಶಿಷ್ಟ ಪಂಗಡ', 'scheduled tribe', 'st', 'एसटी', 'अनुसूचित जनजाति'],
  OBC: ['ಹಿಂದುಳಿದ', 'obc', 'backward', 'ओबीसी', 'पिछड़ा'],
  GM: ['ಸಾಮಾನ್ಯ', 'general', 'gm', 'सामान्य'],
  ordinary: ['ಸಾಮಾನ್ಯ', 'ordinary', 'normal', 'साधारण'],
  special: ['ವಿಶೇಷ', 'special', 'विशेष'],
}
// checked first so "not married" never matches "married", "no card" never matches "no"
const ORDER = ['single', 'widow', 'divorced', 'separated', 'married', 'none', 'AAY', 'BPL', 'APL', 'female', 'male', 'other', 'SC', 'ST', 'OBC', 'GM', 'special', 'ordinary']

export function matchSpoken(question, spoken) {
  const t = norm(spoken)
  if (!t || !question) return null
  if (has(t, DONT_KNOW)) return { dontKnow: true }
  if (question.type === 'yesno') {
    const y = has(t, YES), n = has(t, NO)
    if (n && !y) return { value: false }
    if (y && !n) return { value: true }
    if (y && n) return { value: t.indexOf(YES.find(w => t.includes(w))) < t.indexOf(NO.find(w => t.includes(w))) }   // first word wins
    return null
  }
  if (question.type === 'choice') {
    const opts = question.options || []
    const vals = [...ORDER.filter(v => opts.some(o => o.value === v)), ...opts.map(o => o.value).filter(v => !ORDER.includes(v))]
    for (const v of vals) {
      const o = opts.find(x => x.value === v)
      const words = [...(SYN[v] || []), ...Object.values(o?.label || {}).map(norm).filter(l => l.length > 2)]
      if (has(t, words.map(norm))) return { value: v }
    }
    if (opts.some(o => o.value === 'none') && has(t, NO)) return { value: 'none' }
  }
  return null
}
