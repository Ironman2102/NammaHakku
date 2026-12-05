// Reality-check funnel (phone quick check, Noom-style) – CONTRACT_V5_CATALOG.
// Start: every scheme + service in the catalogue (Seva Sindhu + Central + Karnataka).
// Each answer rules out entries whose eligibility rules you fail → the count only goes DOWN.
// "Don't know" never rules anything out (unknown fields never fail a rule).
import { evaluateRule } from './matching.js'

/** Why a group was ruled out – keyed by the profile field that failed. */
export const REASON = {
  owns_business: { en: 'licences and services for shops, factories and businesses', kn: 'ಅಂಗಡಿ, ಕಾರ್ಖಾನೆ, ವ್ಯಾಪಾರದ ಪರವಾನಗಿಗಳು', hi: 'दुकान, कारखाने और व्यापार के लाइसेंस' },
  is_student: { en: 'scholarships, hostels and exam services', kn: 'ವಿದ್ಯಾರ್ಥಿವೇತನ, ಹಾಸ್ಟೆಲ್, ಪರೀಕ್ಷೆ ಸೇವೆಗಳು', hi: 'छात्रवृत्ति, हॉस्टल और परीक्षा सेवाएँ' },
  is_farmer: { en: 'farm, crop and land schemes', kn: 'ಕೃಷಿ, ಬೆಳೆ, ಭೂಮಿ ಯೋಜನೆಗಳು', hi: 'खेती, फ़सल और ज़मीन की योजनाएँ' },
  gender: { en: 'schemes only for the other gender', kn: 'ಇನ್ನೊಂದು ಲಿಂಗದವರಿಗೆ ಮಾತ್ರ ಇರುವ ಯೋಜನೆಗಳು', hi: 'सिर्फ़ दूसरे लिंग के लिए योजनाएँ' },
  marital_status: { en: 'schemes for a different marital status (widows, marriage help…)', kn: 'ಬೇರೆ ವೈವಾಹಿಕ ಸ್ಥಿತಿಯವರ ಯೋಜನೆಗಳು', hi: 'दूसरी वैवाहिक स्थिति वालों की योजनाएँ' },
  age: { en: 'schemes for a different age group', kn: 'ಬೇರೆ ವಯಸ್ಸಿನವರ ಯೋಜನೆಗಳು', hi: 'दूसरे आयु वर्ग की योजनाएँ' },
  ration_card: { en: 'schemes that need a BPL / Antyodaya card', kn: 'BPL / ಅಂತ್ಯೋದಯ ಕಾರ್ಡ್ ಬೇಕಾದ ಯೋಜನೆಗಳು', hi: 'BPL / अंत्योदय कार्ड वाली योजनाएँ' },
  annual_income: { en: 'schemes with a lower income limit', kn: 'ಕಡಿಮೆ ಆದಾಯ ಮಿತಿಯ ಯೋಜನೆಗಳು', hi: 'कम आय सीमा वाली योजनाएँ' },
  caste_category: { en: 'schemes for other caste groups', kn: 'ಬೇರೆ ಜಾತಿ ವರ್ಗಗಳ ಯೋಜನೆಗಳು', hi: 'दूसरे जाति वर्गों की योजनाएँ' },
  disability: { en: 'schemes for people with disability', kn: 'ಅಂಗವಿಕಲರ ಯೋಜನೆಗಳು', hi: 'दिव्यांगों की योजनाएँ' },
  ex_serviceman_family: { en: 'schemes for army families', kn: 'ಸೈನಿಕ ಕುಟುಂಬಗಳ ಯೋಜನೆಗಳು', hi: 'सैनिक परिवारों की योजनाएँ' },
  receiving_pension: { en: 'pensions you cannot draw twice', kn: 'ಎರಡು ಬಾರಿ ಪಡೆಯಲಾಗದ ಪಿಂಚಣಿಗಳು', hi: 'दो बार न मिलने वाली पेंशन' },
  occupation: { en: 'welfare boards for other kinds of work', kn: 'ಬೇರೆ ಕೆಲಸದವರ ಕಲ್ಯಾಣ ಮಂಡಳಿ ಯೋಜನೆಗಳು', hi: 'दूसरे काम वालों के कल्याण बोर्ड' },
  is_minority: { en: 'minority welfare schemes', kn: 'ಅಲ್ಪಸಂಖ್ಯಾತರ ಯೋಜನೆಗಳು', hi: 'अल्पसंख्यक कल्याण योजनाएँ' },
  residence: { en: 'schemes only for villages or only for towns', kn: 'ಹಳ್ಳಿ ಅಥವಾ ನಗರಕ್ಕೆ ಮಾತ್ರ ಇರುವ ಯೋಜನೆಗಳು', hi: 'सिर्फ़ गाँव या सिर्फ़ शहर की योजनाएँ' },
  pregnant_or_new_mother: { en: 'schemes for pregnant women and new mothers', kn: 'ಗರ್ಭಿಣಿಯರು ಮತ್ತು ಬಾಣಂತಿಯರ ಯೋಜನೆಗಳು', hi: 'गर्भवती और नई माताओं की योजनाएँ' },
  spouse_died_in_service: { en: 'schemes for deaths in service', kn: 'ಸೇವೆಯಲ್ಲಿದ್ದಾಗ ಮರಣದ ಯೋಜನೆಗಳು', hi: 'सेवा में मृत्यु की योजनाएँ' },
  death_due_to_service: { en: 'schemes for service-linked deaths', kn: 'ಸೇವೆಗೆ ಸಂಬಂಧಿಸಿದ ಮರಣದ ಯೋಜನೆಗಳು', hi: 'सेवा से जुड़ी मृत्यु की योजनाएँ' },
  family_pension_type: { en: 'family-pension corrections', kn: 'ಕುಟುಂಬ ಪಿಂಚಣಿ ತಿದ್ದುಪಡಿಗಳು', hi: 'परिवार पेंशन सुधार' },
}
REASON.monthly_income = REASON.annual_income

/** Extra yes/no questions asked first on the phone – they cut the most entries. Defs live in questions.js. */
export const FUNNEL_QUESTIONS = [{ field: 'owns_business' }, { field: 'is_student' }, { field: 'is_farmer' }]
export const FUNNEL_FIELDS = FUNNEL_QUESTIONS.map(q => q.field)

/** { total, open, cut: {field: n} } – how many catalogue entries are still open to this profile. */
export function funnel(schemes, profile) {
  const p = profile || {}
  const cut = {}
  let open = 0
  for (const s of schemes || []) {
    let by = null
    for (const r of s.rules || []) if (evaluateRule(r, p) === false) { by = r.field; break }
    if (by) cut[by] = (cut[by] || 0) + 1
    else open++
  }
  return { total: (schemes || []).length, open, cut }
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
