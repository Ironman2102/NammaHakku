// Manager-owned route table. Screens are owned by agents (see CONTRACT.md).
import { lazy } from 'react'
const L = f => lazy(f)
export const routes = [
  { path: '/', Component: L(() => import('./screens/Home.jsx')) },
  { path: '/check', Component: L(() => import('./screens/check/Check.jsx')) },
  { path: '/map', Component: L(() => import('./screens/map/DocMap.jsx')) },
  { path: '/privacy', Component: L(() => import('./screens/Privacy.jsx')) },
  { path: '/who', Component: L(() => import('./screens/Who.jsx')) },
  { path: '/settings', Component: L(() => import('./screens/Settings.jsx')) },
  { path: '/wallet', Component: L(() => import('./screens/Wallet.jsx')) },
  { path: '/confirm', Component: L(() => import('./screens/Confirm.jsx')) },
  { path: '/letter', Component: L(() => import('./screens/Letter.jsx')) },
  { path: '/questions', Component: L(() => import('./screens/Questions.jsx')) },
  { path: '/results', Component: L(() => import('./screens/Results.jsx')) },
  { path: '/family', Component: L(() => import('./screens/Family.jsx')) },
  { path: '/life', Component: L(() => import('./screens/LifeEvents.jsx')) },
  { path: '/apply/:schemeId', Component: L(() => import('./screens/Apply.jsx')) },
  { path: '/login-guide/:schemeId', Component: L(() => import('./screens/LoginGuide.jsx')) },
  { path: '/tracker', Component: L(() => import('./screens/Tracker.jsx')) },
  { path: '/rti', Component: L(() => import('./screens/Rti.jsx')) },
  { path: '/rti/result', Component: L(() => import('./screens/RtiResult.jsx')) },
  { path: '/rti/send', Component: L(() => import('./screens/RtiSend.jsx')) },
  { path: '/rti/print', Component: L(() => import('./screens/RtiPrint.jsx')) },
]
