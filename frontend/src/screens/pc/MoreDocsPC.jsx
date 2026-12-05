// PC: /more-docs – same page in the full-screen PC shell.
import PCLayout from '../../components/pc/PCLayout.jsx'
import { MoreDocsBody, MD } from '../../components/MoreDocs.jsx'
import { useStore } from '../../lib/store.js'
export default function MoreDocsPC() {
  const [state] = useStore()
  const x = MD[state.lang || 'kn'] || MD.en
  return <PCLayout title={x.title} subtitle={x.kicker} back="/results"><MoreDocsBody wide /></PCLayout>
}
