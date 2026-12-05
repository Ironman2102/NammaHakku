// A2 – Question bank for the smart questionnaire (one question per profile field used in scheme rules).
// Shape: { field, type:'yesno'|'number'|'choice', options?:[{value, label:{en,kn,hi}}], q:{en,kn,hi}, unit? }
// yesno questions also carry options (true/false) so the UI can render them the same way as choices.
// "Don't know" is handled by the UI (leave field null, mark answered) – label in DONT_KNOW.

export const YES = { en: 'Yes', kn: 'ಹೌದು', hi: 'हाँ' }
export const NO = { en: 'No', kn: 'ಇಲ್ಲ', hi: 'नहीं' }
export const DONT_KNOW = { en: "Don't know", kn: 'ಗೊತ್ತಿಲ್ಲ', hi: 'पता नहीं' }

const yesno = [
  { value: true, label: YES },
  { value: false, label: NO },
]

export const QUESTIONS = [
  {
    field: 'marital_status',
    type: 'choice',
    q: { en: 'Are you married?', kn: 'ನಿಮಗೆ ಮದುವೆ ಆಗಿದೆಯಾ?', hi: 'क्या आपकी शादी हुई है?' },
    options: [
      { value: 'married', label: { en: 'Married', kn: 'ಮದುವೆ ಆಗಿದೆ', hi: 'शादीशुदा' } },
      { value: 'widow', label: { en: 'Widow (husband has passed away)', kn: 'ವಿಧವೆ (ಗಂಡ ತೀರಿಹೋಗಿದ್ದಾರೆ)', hi: 'विधवा (पति का देहांत हो गया)' } },
      { value: 'single', label: { en: 'Not married', kn: 'ಮದುವೆ ಆಗಿಲ್ಲ', hi: 'शादी नहीं हुई' } },
      { value: 'divorced', label: { en: 'Divorced', kn: 'ವಿಚ್ಛೇದನ ಆಗಿದೆ', hi: 'तलाक हो गया' } },
      { value: 'separated', label: { en: 'Living separately', kn: 'ಬೇರೆ ಬೇರೆ ಇದ್ದೇವೆ', hi: 'अलग रहते हैं' } },
    ],
  },
  {
    field: 'ex_serviceman_family',
    type: 'yesno',
    q: {
      en: 'Did your husband or father serve in the army, navy or air force?',
      kn: 'ನಿಮ್ಮ ಗಂಡ ಅಥವಾ ತಂದೆ ಸೈನ್ಯದಲ್ಲಿ ಕೆಲಸ ಮಾಡಿದ್ದಾರಾ?',
      hi: 'क्या आपके पति या पिता सेना में थे?',
    },
    options: yesno,
  },
  // Special family pension (armed forces) – only asked for ex-servicemen widows; usually filled from the death certificate / PPO.
  {
    field: 'spouse_died_in_service',
    type: 'yesno',
    q: {
      en: 'Did your husband pass away while he was still serving in the forces?',
      kn: 'ನಿಮ್ಮ ಗಂಡ ಸೇನೆಯಲ್ಲಿ ಸೇವೆಯಲ್ಲಿದ್ದಾಗಲೇ ತೀರಿಹೋದರಾ?',
      hi: 'क्या आपके पति की मृत्यु सेना में नौकरी के दौरान हुई?',
    },
    options: yesno,
  },
  {
    field: 'death_due_to_service',
    type: 'yesno',
    q: {
      en: 'Did a doctor or medical board say his illness or injury was caused or made worse by his service?',
      kn: 'ಅವರ ಕಾಯಿಲೆ ಅಥವಾ ಗಾಯ ಸೇನಾ ಸೇವೆಯಿಂದ ಬಂತು ಅಥವಾ ಹೆಚ್ಚಾಯಿತು ಎಂದು ವೈದ್ಯರು ಹೇಳಿದ್ದಾರಾ?',
      hi: 'क्या डॉक्टर या मेडिकल बोर्ड ने कहा कि उनकी बीमारी या चोट सेना की सेवा से हुई या बढ़ी?',
    },
    options: yesno,
  },
  {
    field: 'family_pension_type',
    type: 'choice',
    q: { en: 'Which family pension do you get now?', kn: 'ನಿಮಗೆ ಈಗ ಯಾವ ಕುಟುಂಬ ಪಿಂಚಣಿ ಬರುತ್ತಿದೆ?', hi: 'आपको अभी कौन सी पारिवारिक पेंशन मिलती है?' },
    options: [
      { value: 'ordinary', label: { en: 'Ordinary family pension', kn: 'ಸಾಮಾನ್ಯ ಕುಟುಂಬ ಪಿಂಚಣಿ', hi: 'साधारण पारिवारिक पेंशन' } },
      { value: 'special', label: { en: 'Special family pension', kn: 'ವಿಶೇಷ ಕುಟುಂಬ ಪಿಂಚಣಿ', hi: 'विशेष पारिवारिक पेंशन' } },
      { value: 'none', label: { en: 'No family pension', kn: 'ಕುಟುಂಬ ಪಿಂಚಣಿ ಬರುತ್ತಿಲ್ಲ', hi: 'कोई पारिवारिक पेंशन नहीं' } },
    ],
  },
  {
    field: 'monthly_income',
    type: 'number',
    unit: '₹',
    q: {
      en: 'About how much does your family earn in a month (in rupees)?',
      kn: 'ನಿಮ್ಮ ಮನೆಗೆ ತಿಂಗಳಿಗೆ ಸುಮಾರು ಎಷ್ಟು ರೂಪಾಯಿ ಆದಾಯ ಬರುತ್ತದೆ?',
      hi: 'आपके घर की महीने की कमाई लगभग कितने रुपये है?',
    },
  },
  {
    field: 'receiving_pension',
    type: 'yesno',
    q: {
      en: 'Are you already getting any pension from the government?',
      kn: 'ನಿಮಗೆ ಈಗಾಗಲೇ ಸರ್ಕಾರದಿಂದ ಯಾವುದಾದರೂ ಪಿಂಚಣಿ ಬರುತ್ತಿದೆಯಾ?',
      hi: 'क्या आपको अभी सरकार से कोई पेंशन मिल रही है?',
    },
    options: yesno,
  },
  {
    field: 'is_student',
    type: 'yesno',
    q: {
      en: 'Are you studying in a school or college now?',
      kn: 'ನೀವು ಈಗ ಶಾಲೆ ಅಥವಾ ಕಾಲೇಜಿನಲ್ಲಿ ಓದುತ್ತಿದ್ದೀರಾ?',
      hi: 'क्या आप अभी स्कूल या कॉलेज में पढ़ रहे हैं?',
    },
    options: yesno,
  },
  {
    field: 'disability',
    type: 'yesno',
    q: {
      en: 'Do you have a disability?',
      kn: 'ನಿಮಗೆ ಯಾವುದಾದರೂ ಅಂಗವೈಕಲ್ಯ ಇದೆಯಾ?',
      hi: 'क्या आपको कोई विकलांगता है?',
    },
    options: yesno,
  },
  {
    field: 'caste_category',
    type: 'choice',
    q: { en: 'Which category do you belong to?', kn: 'ನೀವು ಯಾವ ವರ್ಗಕ್ಕೆ ಸೇರಿದವರು?', hi: 'आप किस वर्ग से हैं?' },
    options: [
      { value: 'SC', label: { en: 'Scheduled Caste (SC)', kn: 'ಪರಿಶಿಷ್ಟ ಜಾತಿ (SC)', hi: 'अनुसूचित जाति (SC)' } },
      { value: 'ST', label: { en: 'Scheduled Tribe (ST)', kn: 'ಪರಿಶಿಷ್ಟ ಪಂಗಡ (ST)', hi: 'अनुसूचित जनजाति (ST)' } },
      { value: 'OBC', label: { en: 'Backward Class (OBC)', kn: 'ಹಿಂದುಳಿದ ವರ್ಗ (OBC)', hi: 'पिछड़ा वर्ग (OBC)' } },
      { value: 'GM', label: { en: 'General (GM)', kn: 'ಸಾಮಾನ್ಯ ವರ್ಗ (GM)', hi: 'सामान्य वर्ग (GM)' } },
    ],
  },
  {
    field: 'ration_card',
    type: 'choice',
    q: { en: 'Which ration card does your family have?', kn: 'ನಿಮ್ಮ ಮನೆಯಲ್ಲಿ ಯಾವ ರೇಷನ್ ಕಾರ್ಡ್ ಇದೆ?', hi: 'आपके घर में कौन सा राशन कार्ड है?' },
    options: [
      { value: 'BPL', label: { en: 'BPL card', kn: 'ಬಿಪಿಎಲ್ (BPL) ಕಾರ್ಡ್', hi: 'बीपीएल (BPL) कार्ड' } },
      { value: 'AAY', label: { en: 'Antyodaya (AAY) card', kn: 'ಅಂತ್ಯೋದಯ (AAY) ಕಾರ್ಡ್', hi: 'अंत्योदय (AAY) कार्ड' } },
      { value: 'APL', label: { en: 'APL card', kn: 'ಎಪಿಎಲ್ (APL) ಕಾರ್ಡ್', hi: 'एपीएल (APL) कार्ड' } },
    ],
  },
  {
    field: 'age',
    type: 'number',
    q: { en: 'How old are you?', kn: 'ನಿಮ್ಮ ವಯಸ್ಸು ಎಷ್ಟು?', hi: 'आपकी उम्र कितनी है?' },
  },
  {
    field: 'gender',
    type: 'choice',
    q: { en: 'Are you a woman or a man?', kn: 'ನೀವು ಹೆಂಗಸಾ ಅಥವಾ ಗಂಡಸಾ?', hi: 'आप महिला हैं या पुरुष?' },
    options: [
      { value: 'female', label: { en: 'Woman', kn: 'ಹೆಂಗಸು', hi: 'महिला' } },
      { value: 'male', label: { en: 'Man', kn: 'ಗಂಡಸು', hi: 'पुरुष' } },
      { value: 'other', label: { en: 'Other', kn: 'ಇತರೆ', hi: 'अन्य' } },
    ],
  },
]

/** Rule fields that are answered by a different question (annual income is asked monthly). */
export const FIELD_ALIASES = { annual_income: 'monthly_income' }

export const questionFor = field => QUESTIONS.find(q => q.field === (FIELD_ALIASES[field] || field)) || null

export default QUESTIONS
