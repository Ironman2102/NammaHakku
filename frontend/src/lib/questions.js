// A2 – Question bank for the smart questionnaire (one question per profile field used in scheme rules).
// Shape: { field, type:'yesno'|'number'|'choice', icon, q:{en,kn,hi}, help:{en,kn,hi}, options?:[{value, label:{en,kn,hi}}], unit? }
//   q    – one short, plain question (one idea). Spoken aloud by the 🔊 button, so keep it natural.
//   help – one line under the question: why we ask, or an example. "A rough answer is fine" where it helps.
//   option labels – short (phone strips a trailing "(...)"), no jargon; acronyms only next to a plain word.
// yesno questions also carry options (true/false) so the UI can render them the same way as choices.
// "Don't know" is handled by the UI (leave field null, mark answered) – label in DONT_KNOW.
// A-Questions: field / type / option values are unchanged (matching engine + tests depend on them);
// ration_card gained a 'none' option ("No ration card") – it simply fails every BPL/AAY rule, as it should.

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
    icon: '💍',
    q: {
      en: 'Are you married? Or has your husband or wife passed away?',
      kn: 'ನಿಮಗೆ ಮದುವೆ ಆಗಿದೆಯಾ? ಅಥವಾ ಗಂಡ/ಹೆಂಡತಿ ತೀರಿಹೋಗಿದ್ದಾರಾ?',
      hi: 'क्या आपकी शादी हुई है? या पति/पत्नी गुज़र गए हैं?',
    },
    help: {
      en: 'Widows and women living alone can get a monthly pension.',
      kn: 'ವಿಧವೆಯರಿಗೆ ಮತ್ತು ಒಂಟಿ ಮಹಿಳೆಯರಿಗೆ ತಿಂಗಳ ಪಿಂಚಣಿ ಸಿಗಬಹುದು.',
      hi: 'विधवा और अकेली रहने वाली महिलाओं को हर महीने पेंशन मिल सकती है।',
    },
    options: [
      { value: 'married', label: { en: 'Married', kn: 'ಮದುವೆ ಆಗಿದೆ', hi: 'शादीशुदा' } },
      { value: 'widow', label: { en: 'Husband/wife died', kn: 'ಗಂಡ/ಹೆಂಡತಿ ತೀರಿಹೋಗಿದ್ದಾರೆ', hi: 'पति/पत्नी गुज़र गए' } },
      { value: 'single', label: { en: 'Never married', kn: 'ಮದುವೆ ಆಗಿಲ್ಲ', hi: 'शादी नहीं हुई' } },
      { value: 'divorced', label: { en: 'Divorced', kn: 'ವಿಚ್ಛೇದನ ಆಗಿದೆ', hi: 'तलाक हो गया' } },
      { value: 'separated', label: { en: 'Living apart', kn: 'ಬೇರೆಯಾಗಿ ಇದ್ದೇವೆ', hi: 'अलग रहते हैं' } },
    ],
  },
  {
    field: 'ex_serviceman_family',
    type: 'yesno',
    icon: '🎖️',
    q: {
      en: 'Did your husband or father serve in the army, navy or air force?',
      kn: 'ನಿಮ್ಮ ಗಂಡ ಅಥವಾ ತಂದೆ ಸೈನ್ಯ, ನೌಕಾಪಡೆ ಅಥವಾ ವಾಯುಪಡೆಯಲ್ಲಿ ಕೆಲಸ ಮಾಡಿದ್ದರಾ?',
      hi: 'क्या आपके पति या पिता थल सेना, नौसेना या वायुसेना में थे?',
    },
    help: {
      en: "Soldiers' families can get extra pensions and help.",
      kn: 'ಸೈನಿಕರ ಕುಟುಂಬಗಳಿಗೆ ಹೆಚ್ಚುವರಿ ಪಿಂಚಣಿ ಮತ್ತು ಸಹಾಯ ಸಿಗಬಹುದು.',
      hi: 'सैनिकों के परिवारों को अतिरिक्त पेंशन और मदद मिल सकती है।',
    },
    options: yesno,
  },
  // Special family pension (armed forces) – only asked for an army-family widow, as a chain (see matching.js SFP_CHAIN).
  {
    field: 'spouse_died_in_service',
    type: 'yesno',
    icon: '🎖️',
    q: {
      en: 'Did your husband die while he was still serving in the army, navy or air force?',
      kn: 'ನಿಮ್ಮ ಗಂಡ ಸೈನ್ಯದಲ್ಲಿ ಕೆಲಸದಲ್ಲಿ ಇರುವಾಗಲೇ ತೀರಿಹೋದರಾ?',
      hi: 'क्या आपके पति की मौत तब हुई जब वे सेना में नौकरी पर ही थे?',
    },
    help: {
      en: "Families of soldiers who died in service may get a higher 'special family pension'.",
      kn: "ಕೆಲಸದಲ್ಲಿದ್ದಾಗಲೇ ತೀರಿಹೋದ ಸೈನಿಕರ ಕುಟುಂಬಕ್ಕೆ ಹೆಚ್ಚಿನ 'ವಿಶೇಷ ಕುಟುಂಬ ಪಿಂಚಣಿ' ಸಿಗಬಹುದು.",
      hi: "नौकरी के दौरान गुज़रे सैनिकों के परिवार को ज़्यादा 'विशेष पारिवारिक पेंशन' मिल सकती है।",
    },
    options: yesno,
  },
  {
    field: 'death_due_to_service',
    type: 'yesno',
    icon: '🩺',
    q: {
      en: 'Was his death linked to his service – an injury or an illness from duty?',
      kn: 'ಅವರು ತೀರಿಹೋಗಲು ಡ್ಯೂಟಿಯಲ್ಲಿ ಆದ ಗಾಯ ಅಥವಾ ಕಾಯಿಲೆ ಕಾರಣವಾ?',
      hi: 'क्या उनकी मौत ड्यूटी से जुड़ी थी – ड्यूटी में लगी चोट या हुई बीमारी से?',
    },
    help: {
      en: "Usually written in his service or medical board papers. Not sure? Choose 'Don't know' – we can help you ask for these papers with an RTI.",
      kn: "ಇದು ಸಾಮಾನ್ಯವಾಗಿ ಅವರ ಸೇವಾ ದಾಖಲೆ ಅಥವಾ ಮೆಡಿಕಲ್ ಬೋರ್ಡ್ ಕಾಗದಗಳಲ್ಲಿ ಇರುತ್ತದೆ. ಗೊತ್ತಿಲ್ಲದಿದ್ದರೆ 'ಗೊತ್ತಿಲ್ಲ' ಒತ್ತಿ – RTI ಮೂಲಕ ಆ ಕಾಗದ ಕೇಳಲು ನಾವು ಸಹಾಯ ಮಾಡುತ್ತೇವೆ.",
      hi: "यह आमतौर पर उनके सेवा या मेडिकल बोर्ड के कागज़ों में लिखा होता है। पक्का नहीं? 'पता नहीं' चुनें – RTI से ये कागज़ माँगने में हम मदद करेंगे।",
    },
    options: yesno,
  },
  {
    field: 'family_pension_type',
    type: 'choice',
    icon: '📜',
    q: {
      en: 'What kind of family pension do you get now?',
      kn: 'ನಿಮಗೆ ಈಗ ಯಾವ ರೀತಿಯ ಕುಟುಂಬ ಪಿಂಚಣಿ ಬರುತ್ತಿದೆ?',
      hi: 'आपको अभी किस तरह की पारिवारिक पेंशन मिलती है?',
    },
    help: {
      en: 'It is written on your pension order (PPO). Getting "ordinary" when it should be "special" means you are paid less.',
      kn: 'ಇದು ನಿಮ್ಮ ಪಿಂಚಣಿ ಆದೇಶ (PPO) ಕಾಗದದಲ್ಲಿ ಬರೆದಿರುತ್ತದೆ. "ವಿಶೇಷ" ಬದಲು "ಸಾಮಾನ್ಯ" ಬರುತ್ತಿದ್ದರೆ ಕಡಿಮೆ ಹಣ ಸಿಗುತ್ತಿದೆ.',
      hi: 'यह आपके पेंशन आदेश (PPO) पर लिखा होता है। "विशेष" की जगह "साधारण" मिल रही हो तो आपको कम पैसा मिल रहा है।',
    },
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
    icon: '💰',
    q: {
      en: 'About how much money does your whole family earn in a month?',
      kn: 'ನಿಮ್ಮ ಇಡೀ ಮನೆಗೆ ತಿಂಗಳಿಗೆ ಸುಮಾರು ಎಷ್ಟು ದುಡ್ಡು ಬರುತ್ತದೆ?',
      hi: 'आपके पूरे परिवार की महीने की कमाई लगभग कितनी है?',
    },
    help: {
      en: 'Add up what everyone at home earns. A rough number is fine.',
      kn: 'ಮನೆಯಲ್ಲಿ ಎಲ್ಲರ ಸಂಪಾದನೆ ಸೇರಿಸಿ ಹೇಳಿ. ಅಂದಾಜು ಸಾಕು.',
      hi: 'घर में सबकी कमाई जोड़कर बताइए। अंदाज़ा काफ़ी है।',
    },
  },
  {
    field: 'receiving_pension',
    type: 'yesno',
    icon: '🧾',
    q: {
      en: 'Do you already get any pension from the government?',
      kn: 'ನಿಮಗೆ ಈಗಾಗಲೇ ಸರ್ಕಾರದಿಂದ ಯಾವುದಾದರೂ ಪಿಂಚಣಿ ಬರುತ್ತಿದೆಯಾ?',
      hi: 'क्या आपको अभी सरकार से कोई पेंशन मिल रही है?',
    },
    help: {
      en: 'For example old-age, widow or disability pension.',
      kn: 'ಉದಾಹರಣೆಗೆ ವೃದ್ಧಾಪ್ಯ, ವಿಧವಾ ಅಥವಾ ಅಂಗವಿಕಲರ ಪಿಂಚಣಿ.',
      hi: 'जैसे बुढ़ापा, विधवा या विकलांग पेंशन।',
    },
    options: yesno,
  },
  {
    field: 'is_student',
    type: 'yesno',
    icon: '🎓',
    q: {
      en: 'Is anyone in your family going to school or college?',
      kn: 'ನಿಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಯಾರಾದರೂ ಶಾಲೆ ಅಥವಾ ಕಾಲೇಜಿಗೆ ಹೋಗುತ್ತಿದ್ದಾರಾ?',
      hi: 'क्या आपके परिवार में कोई स्कूल या कॉलेज जाता है?',
    },
    help: {
      en: 'You can apply for scholarships, hostels and bus passes in their name – yours or your child’s.',
      kn: 'ಅವರ ಹೆಸರಿನಲ್ಲಿ – ನಿಮ್ಮದು ಅಥವಾ ನಿಮ್ಮ ಮಗುವಿನದು – ವಿದ್ಯಾರ್ಥಿವೇತನ, ಹಾಸ್ಟೆಲ್, ಬಸ್ ಪಾಸ್‌ಗೆ ಅರ್ಜಿ ಹಾಕಬಹುದು.',
      hi: 'उनके नाम पर – आपके या आपके बच्चे के – छात्रवृत्ति, हॉस्टल और बस पास के लिए आवेदन कर सकते हैं।',
    },
    options: yesno,
  },
  {
    field: 'disability',
    type: 'yesno',
    icon: '♿',
    q: {
      en: 'Do you have trouble seeing, hearing, walking, or any other disability?',
      kn: 'ನಿಮಗೆ ಕಣ್ಣು, ಕಿವಿ, ನಡೆಯುವುದರಲ್ಲಿ ತೊಂದರೆ ಅಥವಾ ಬೇರೆ ಯಾವುದಾದರೂ ಅಂಗವೈಕಲ್ಯ ಇದೆಯಾ?',
      hi: 'क्या आपको देखने, सुनने, चलने में दिक्कत या कोई और विकलांगता है?',
    },
    help: {
      en: 'With a disability certificate (40% or more) you can get a monthly pension.',
      kn: 'ಅಂಗವಿಕಲ ಪ್ರಮಾಣಪತ್ರ (40% ಅಥವಾ ಹೆಚ್ಚು) ಇದ್ದರೆ ತಿಂಗಳ ಪಿಂಚಣಿ ಸಿಗಬಹುದು.',
      hi: 'विकलांगता प्रमाणपत्र (40% या ज़्यादा) हो तो हर महीने पेंशन मिल सकती है।',
    },
    options: yesno,
  },
  {
    field: 'caste_category',
    type: 'choice',
    icon: '🏷️',
    q: {
      en: 'Which caste group do you belong to?',
      kn: 'ನೀವು ಯಾವ ಜಾತಿ ವರ್ಗಕ್ಕೆ ಸೇರಿದವರು?',
      hi: 'आप किस जाति वर्ग से हैं?',
    },
    help: {
      en: 'Some schemes are only for SC, ST or backward classes. It is on your caste certificate.',
      kn: 'ಕೆಲವು ಯೋಜನೆಗಳು SC, ST, ಹಿಂದುಳಿದ ವರ್ಗದವರಿಗೆ ಮಾತ್ರ. ಇದು ನಿಮ್ಮ ಜಾತಿ ಪ್ರಮಾಣಪತ್ರದಲ್ಲಿ ಇರುತ್ತದೆ.',
      hi: 'कुछ योजनाएँ सिर्फ़ SC, ST या पिछड़े वर्ग के लिए हैं। यह आपके जाति प्रमाणपत्र पर लिखा होता है।',
    },
    options: [
      { value: 'SC', label: { en: 'SC – Scheduled Caste', kn: 'SC – ಪರಿಶಿಷ್ಟ ಜಾತಿ', hi: 'SC – अनुसूचित जाति' } },
      { value: 'ST', label: { en: 'ST – Scheduled Tribe', kn: 'ST – ಪರಿಶಿಷ್ಟ ಪಂಗಡ', hi: 'ST – अनुसूचित जनजाति' } },
      { value: 'OBC', label: { en: 'OBC – Backward Class', kn: 'OBC – ಹಿಂದುಳಿದ ವರ್ಗ', hi: 'OBC – पिछड़ा वर्ग' } },
      { value: 'GM', label: { en: 'General', kn: 'ಸಾಮಾನ್ಯ ವರ್ಗ', hi: 'सामान्य वर्ग' } },
    ],
  },
  {
    field: 'ration_card',
    type: 'choice',
    icon: '🪪',
    q: {
      en: 'Which ration card does your family have?',
      kn: 'ನಿಮ್ಮ ಮನೆಯಲ್ಲಿ ಯಾವ ರೇಷನ್ ಕಾರ್ಡ್ ಇದೆ?',
      hi: 'आपके परिवार के पास कौन-सा राशन कार्ड है?',
    },
    help: {
      en: 'It is printed on the card: BPL / Priority, Antyodaya (AAY) or APL.',
      kn: 'ಕಾರ್ಡ್ ಮೇಲೆ ಬರೆದಿರುತ್ತದೆ: ಬಿಪಿಎಲ್ / ಆದ್ಯತಾ, ಅಂತ್ಯೋದಯ ಅಥವಾ ಎಪಿಎಲ್.',
      hi: 'कार्ड पर लिखा होता है: BPL / प्राथमिकता, अंत्योदय (AAY) या APL।',
    },
    options: [
      { value: 'BPL', label: { en: 'BPL card (Priority)', kn: 'ಬಿಪಿಎಲ್ ಕಾರ್ಡ್ (ಆದ್ಯತಾ)', hi: 'BPL कार्ड (प्राथमिकता)' } },
      { value: 'AAY', label: { en: 'Antyodaya card (AAY)', kn: 'ಅಂತ್ಯೋದಯ ಕಾರ್ಡ್', hi: 'अंत्योदय कार्ड (AAY)' } },
      { value: 'APL', label: { en: 'APL card', kn: 'ಎಪಿಎಲ್ ಕಾರ್ಡ್', hi: 'APL कार्ड' } },
      { value: 'none', label: { en: 'No ration card', kn: 'ರೇಷನ್ ಕಾರ್ಡ್ ಇಲ್ಲ', hi: 'राशन कार्ड नहीं है' } },
    ],
  },
  {
    field: 'age',
    type: 'number',
    icon: '🎂',
    q: { en: 'How old are you?', kn: 'ನಿಮ್ಮ ವಯಸ್ಸು ಎಷ್ಟು?', hi: 'आपकी उम्र कितनी है?' },
    help: {
      en: 'Old-age pension starts at 60. A rough age is fine.',
      kn: 'ವೃದ್ಧಾಪ್ಯ ಪಿಂಚಣಿ 60 ವರ್ಷದಿಂದ ಸಿಗುತ್ತದೆ. ಅಂದಾಜು ವಯಸ್ಸು ಸಾಕು.',
      hi: 'बुढ़ापा पेंशन 60 साल से मिलती है। अंदाज़न उम्र भी चलेगी।',
    },
  },
  {
    field: 'gender',
    type: 'choice',
    icon: '🧍',
    q: { en: 'Are you a woman or a man?', kn: 'ನೀವು ಹೆಂಗಸಾ ಅಥವಾ ಗಂಡಸಾ?', hi: 'आप महिला हैं या पुरुष?' },
    help: {
      en: 'Many schemes, like Gruha Lakshmi (₹2,000 a month), are only for women.',
      kn: 'ಗೃಹಲಕ್ಷ್ಮಿ (ತಿಂಗಳಿಗೆ ₹2,000) ಹಾಗೆ ಅನೇಕ ಯೋಜನೆಗಳು ಮಹಿಳೆಯರಿಗೆ ಮಾತ್ರ.',
      hi: 'गृह लक्ष्मी (₹2,000 महीना) जैसी कई योजनाएँ सिर्फ़ महिलाओं के लिए हैं।',
    },
    options: [
      { value: 'female', label: { en: 'Woman', kn: 'ಹೆಂಗಸು', hi: 'महिला' } },
      { value: 'male', label: { en: 'Man', kn: 'ಗಂಡಸು', hi: 'पुरुष' } },
      { value: 'other', label: { en: 'Other', kn: 'ಇತರೆ', hi: 'अन्य' } },
    ],
  },
  {
    field: 'owns_business', type: 'yesno', icon: '🏪',
    q: { en: 'Do you run a shop, business or factory?', kn: 'ನೀವು ಅಂಗಡಿ, ವ್ಯಾಪಾರ ಅಥವಾ ಕಾರ್ಖಾನೆ ನಡೆಸುತ್ತೀರಾ?', hi: 'क्या आप दुकान, व्यापार या कारखाना चलाते हैं?' },
    help: { en: 'Many Seva Sindhu services are licences for businesses.', kn: 'ಸೇವಾ ಸಿಂಧುವಿನ ಹಲವು ಸೇವೆಗಳು ವ್ಯಾಪಾರದ ಪರವಾನಗಿಗಳು.', hi: 'सेवा सिंधु की कई सेवाएँ व्यापार के लाइसेंस हैं।' },
    options: yesno,
  },
  {
    field: 'is_farmer', type: 'yesno', icon: '🌾',
    q: { en: 'Does your family farm or own farm land?', kn: 'ನಿಮ್ಮ ಕುಟುಂಬ ಕೃಷಿ ಮಾಡುತ್ತದೆಯೇ ಅಥವಾ ಕೃಷಿ ಭೂಮಿ ಇದೆಯೇ?', hi: 'क्या आपका परिवार खेती करता है या खेती की ज़मीन है?' },
    help: { en: 'Farm and land schemes are only for farming families.', kn: 'ಕೃಷಿ ಮತ್ತು ಭೂಮಿ ಯೋಜನೆಗಳು ಕೃಷಿ ಕುಟುಂಬಗಳಿಗೆ ಮಾತ್ರ.', hi: 'खेती और ज़मीन की योजनाएँ सिर्फ़ किसान परिवारों के लिए हैं।' },
    options: yesno,
  },
  {
    field: 'occupation', type: 'choice', icon: '🧰',
    q: { en: 'What work do you do?', kn: 'ನೀವು ಯಾವ ಕೆಲಸ ಮಾಡುತ್ತೀರಿ?', hi: 'आप क्या काम करते हैं?' },
    help: { en: 'Workers’ welfare boards give money for education, marriage, illness and pension.', kn: 'ಕಾರ್ಮಿಕ ಕಲ್ಯಾಣ ಮಂಡಳಿಗಳು ಶಿಕ್ಷಣ, ಮದುವೆ, ಚಿಕಿತ್ಸೆ, ಪಿಂಚಣಿಗೆ ಹಣ ಕೊಡುತ್ತವೆ.', hi: 'मज़दूर कल्याण बोर्ड पढ़ाई, शादी, इलाज और पेंशन के लिए पैसे देते हैं।' },
    options: [
      { value: 'none', label: { en: 'No paid work / home', kn: 'ಮನೆ ಕೆಲಸ / ಕೆಲಸ ಇಲ್ಲ', hi: 'घर का काम / कोई काम नहीं' } },
      { value: 'construction_worker', label: { en: 'Construction worker', kn: 'ಕಟ್ಟಡ ಕಾರ್ಮಿಕ', hi: 'निर्माण मज़दूर' } },
      { value: 'unorganised_worker', label: { en: 'Daily wage / house help', kn: 'ದಿನಗೂಲಿ / ಮನೆಗೆಲಸ', hi: 'दिहाड़ी / घरेलू काम' } },
      { value: 'street_vendor', label: { en: 'Street vendor', kn: 'ಬೀದಿ ವ್ಯಾಪಾರಿ', hi: 'रेहड़ी-पटरी विक्रेता' } },
      { value: 'weaver_artisan', label: { en: 'Weaver / artisan', kn: 'ನೇಕಾರ / ಕುಶಲಕರ್ಮಿ', hi: 'बुनकर / कारीगर' } },
      { value: 'fisher', label: { en: 'Fisher', kn: 'ಮೀನುಗಾರ', hi: 'मछुआरा' } },
      { value: 'driver', label: { en: 'Driver', kn: 'ಚಾಲಕ', hi: 'ड्राइवर' } },
      { value: 'private_job', label: { en: 'Private job', kn: 'ಖಾಸಗಿ ಕೆಲಸ', hi: 'प्राइवेट नौकरी' } },
      { value: 'govt_employee', label: { en: 'Government job', kn: 'ಸರ್ಕಾರಿ ಕೆಲಸ', hi: 'सरकारी नौकरी' } },
    ],
  },
  {
    field: 'is_minority', type: 'yesno', icon: '🕌',
    q: { en: 'Are you Muslim, Christian, Sikh, Buddhist, Jain or Parsi?', kn: 'ನೀವು ಮುಸ್ಲಿಂ, ಕ್ರೈಸ್ತ, ಸಿಖ್, ಬೌದ್ಧ, ಜೈನ ಅಥವಾ ಪಾರ್ಸಿ ಧರ್ಮದವರಾ?', hi: 'क्या आप मुस्लिम, ईसाई, सिख, बौद्ध, जैन या पारसी हैं?' },
    help: { en: 'Minority welfare schemes give scholarships, loans and marriage help.', kn: 'ಅಲ್ಪಸಂಖ್ಯಾತ ಯೋಜನೆಗಳು ವಿದ್ಯಾರ್ಥಿವೇತನ, ಸಾಲ, ಮದುವೆ ಸಹಾಯ ಕೊಡುತ್ತವೆ.', hi: 'अल्पसंख्यक योजनाएँ छात्रवृत्ति, कर्ज़ और शादी में मदद देती हैं।' },
    options: yesno,
  },
  {
    field: 'residence', type: 'choice', icon: '🏘️',
    q: { en: 'Do you live in a village or a town/city?', kn: 'ನೀವು ಹಳ್ಳಿಯಲ್ಲಿ ಇದ್ದೀರಾ ಅಥವಾ ಪಟ್ಟಣ/ನಗರದಲ್ಲಿ?', hi: 'आप गाँव में रहते हैं या शहर में?' },
    help: { en: 'Some housing and job schemes are only for villages, some only for towns.', kn: 'ಕೆಲವು ವಸತಿ, ಉದ್ಯೋಗ ಯೋಜನೆಗಳು ಹಳ್ಳಿಗೆ ಮಾತ್ರ, ಕೆಲವು ನಗರಕ್ಕೆ ಮಾತ್ರ.', hi: 'कुछ आवास और रोज़गार योजनाएँ सिर्फ़ गाँव के लिए हैं, कुछ सिर्फ़ शहर के लिए।' },
    options: [
      { value: 'rural', label: { en: 'Village', kn: 'ಹಳ್ಳಿ', hi: 'गाँव' } },
      { value: 'urban', label: { en: 'Town / city', kn: 'ಪಟ್ಟಣ / ನಗರ', hi: 'शहर / कस्बा' } },
    ],
  },
  {
    field: 'pregnant_or_new_mother', type: 'yesno', icon: '🤰',
    q: { en: 'Are you pregnant, or did you have a baby in the last year?', kn: 'ನೀವು ಗರ್ಭಿಣಿಯೇ, ಅಥವಾ ಕಳೆದ ಒಂದು ವರ್ಷದಲ್ಲಿ ಮಗು ಆಗಿದೆಯೇ?', hi: 'क्या आप गर्भवती हैं, या पिछले एक साल में बच्चा हुआ है?' },
    help: { en: 'Mothers get money for nutrition and hospital delivery.', kn: 'ತಾಯಂದಿರಿಗೆ ಪೌಷ್ಟಿಕ ಆಹಾರ ಮತ್ತು ಆಸ್ಪತ್ರೆ ಹೆರಿಗೆಗೆ ಹಣ ಸಿಗುತ್ತದೆ.', hi: 'माँ को पोषण और अस्पताल में डिलीवरी के लिए पैसे मिलते हैं।' },
    options: yesno,
  },
]

/** Rule fields that are answered by a different question (annual income is asked monthly). */
export const FIELD_ALIASES = { annual_income: 'monthly_income' }

export const questionFor = field => QUESTIONS.find(q => q.field === (FIELD_ALIASES[field] || field)) || null

export default QUESTIONS
