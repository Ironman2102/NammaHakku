// Owner: A3. t(key, lang) merges all dictionaries; missing → en → key.
import common from './common.js'; import onboarding from './onboarding.js'; import wallet from './wallet.js'
import results from './results.js'; import apply from './apply.js'; import rti from './rti.js'; import check from './check.js'; import home from './home.js'; import docmap from './docmap.js'
import { useStore } from '../lib/store.js'

const dicts = [common, onboarding, wallet, results, apply, rti, check, home, docmap]

export function t(key, lang = 'kn') {
  for (const d of dicts) if (d?.[lang]?.[key] != null) return d[lang][key]
  for (const d of dicts) if (d?.en?.[key] != null) return d.en[key]
  return key
}

/** const tr = useT(); tr('start') → string in current app language */
export function useT() {
  const [state] = useStore()
  return key => t(key, state.lang)
}

export const LANGS = [
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
]
