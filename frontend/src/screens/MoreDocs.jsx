// Phone: /more-docs – tick extra documents to unlock more schemes.
import Layout from '../components/Layout.jsx'
import { MoreDocsBody, MD } from '../components/MoreDocs.jsx'
import { useStore } from '../lib/store.js'
export default function MoreDocs() {
  const [state] = useStore()
  const x = MD[state.lang || 'kn'] || MD.en
  return <Layout title={x.title} back><MoreDocsBody /></Layout>
}
