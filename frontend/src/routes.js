// Manager-owned route table. Two separate devices: each path has a phone screen and (optionally) a PC screen.
// PC screens live in src/screens/pc/<Name>PC.jsx and are picked up automatically (no edits here needed).
import { lazy, createElement } from 'react'
import { useDevice } from './lib/device.js'
const L = f => lazy(f)
const PC = import.meta.glob('./screens/pc/*PC.jsx')
const pcLazy = {}
for (const [p, loader] of Object.entries(PC)) pcLazy[p.split('/').pop().replace('PC.jsx', '')] = lazy(loader)

/** Renders the PC version of `name` on PC (if it exists), else the phone version. */
function device(name, phone) {
  const Phone = L(phone)
  return function DeviceScreen() {
    const d = useDevice()
    const Pc = pcLazy[name]
    return createElement(d === 'pc' && Pc ? Pc : Phone)
  }
}
export const routes = [
  { path: '/', Component: L(() => import('./screens/Home.jsx')) },                 // has its own phone/PC switch
  { path: '/check', Component: L(() => import('./screens/check/Check.jsx')) },     // has its own phone/PC switch
  { path: '/map', Component: L(() => import('./screens/map/DocMap.jsx')) },        // has its own phone/PC switch
  { path: '/privacy', Component: device('Privacy', () => import('./screens/Privacy.jsx')) },
  { path: '/who', Component: device('Who', () => import('./screens/Who.jsx')) },
  { path: '/settings', Component: device('Settings', () => import('./screens/Settings.jsx')) },
  { path: '/wallet', Component: device('Wallet', () => import('./screens/Wallet.jsx')) },
  { path: '/confirm', Component: device('Confirm', () => import('./screens/Confirm.jsx')) },
  { path: '/letter', Component: device('Letter', () => import('./screens/Letter.jsx')) },
  { path: '/questions', Component: L(() => import('./screens/Questions.jsx')) },
  { path: '/results', Component: device('Results', () => import('./screens/Results.jsx')) },
  { path: '/more-docs', Component: device('MoreDocs', () => import('./screens/MoreDocs.jsx')) },
  { path: '/family', Component: device('Family', () => import('./screens/Family.jsx')) },
  { path: '/life', Component: device('LifeEvents', () => import('./screens/LifeEvents.jsx')) },
  { path: '/apply/:schemeId', Component: device('Apply', () => import('./screens/Apply.jsx')) },
  { path: '/login-guide/:schemeId', Component: device('LoginGuide', () => import('./screens/LoginGuide.jsx')) },
  { path: '/tracker', Component: device('Tracker', () => import('./screens/Tracker.jsx')) },
  { path: '/rti', Component: device('Rti', () => import('./screens/Rti.jsx')) },
  { path: '/rti/result', Component: device('RtiResult', () => import('./screens/RtiResult.jsx')) },
  { path: '/rti/send', Component: device('RtiSend', () => import('./screens/RtiSend.jsx')) },
  { path: '/rti/print', Component: device('RtiPrint', () => import('./screens/RtiPrint.jsx')) },
]
