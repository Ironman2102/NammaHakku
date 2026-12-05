// STUB (manager) – A-Flow replaces this with the real engine. Shape matches CONTRACT_V2.md.
import { useNavigate } from 'react-router-dom'
import { useStore } from './store.js'
export function useQuickCheck() {
  const [state] = useStore(); const nav = useNavigate()
  return { lang: state.lang, t: k => k, profile: null, schemesLoaded: false, question: null, questionText: '', step: 1, maxSteps: 10,
    history: [], answer() {}, dontKnow() {}, back() {}, voice: async () => ({ value: null, valueLabel: '' }),
    matches: [], likely: [], possible: [], totalLikely: 0, totalPossible: 0, newlyAdded: [], done: false,
    finish() {}, reset() {}, goClaim: () => nav('/wallet'), goResults: () => nav('/results') }
}
export default useQuickCheck
