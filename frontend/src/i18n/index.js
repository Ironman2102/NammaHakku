// Owner: A3 (may extend). Stub so imports resolve from the start.
import common from './common.js'; import onboarding from './onboarding.js'; import wallet from './wallet.js'
import results from './results.js'; import apply from './apply.js'; import rti from './rti.js'
const dicts = [common, onboarding, wallet, results, apply, rti]
export function t(key, lang = 'kn') {
  for (const d of dicts) if (d?.[lang]?.[key] != null) return d[lang][key]
  for (const d of dicts) if (d?.en?.[key] != null) return d.en[key]
  return key
}
