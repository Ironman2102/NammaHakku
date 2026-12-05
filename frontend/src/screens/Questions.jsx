// Owner: A-Flow. v2: the questionnaire lives at /check (money first). /questions only redirects:
// → /results once the quick check is done (e.g. after Confirm's "Yes, correct"), else → /check.
import { Navigate } from 'react-router-dom'
import { useStore } from '../lib/store'

export default function Questions() {
  const [state] = useStore()
  const me = state.profiles.find(p => p.id === state.activeProfileId) || null
  return <Navigate to={me?.qc_done ? '/results' : '/check'} replace />
}
