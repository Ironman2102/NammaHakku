// Owner: A-PCApply – small helpers shared by ApplyPC / LoginGuidePC / TrackerPC (not a route: name does not end in PC.jsx).
import { useState } from 'react'
import SpeakButton from '../../components/SpeakButton.jsx'
import { Chip } from '../../components/ui.jsx'
import { t } from '../../i18n/index.js'
import './pcapply.css'

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text) } catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select()
    try { document.execCommand('copy') } catch { /* ignore */ } ta.remove()
  }
}

/** Compact desktop copy button (the phone CopyButton is a 52px pill). */
export function CopyBtn({ text, lang, label, variant = 'secondary', size = 'pca-sm' }) {
  const [done, setDone] = useState(false)
  const go = async () => { await copyText(text); setDone(true); setTimeout(() => setDone(false), 1600) }
  return (
    <button type="button" className={`btn btn-${variant} ${size}`} disabled={!text} onClick={go}>
      {done ? t('ap.copied', lang) : (label || t('ap.copy', lang))}
    </button>
  )
}

export const Say = ({ k }) => <SpeakButton text={t(k, 'kn')} lang="kn-IN" />

export const ST_TONE = { ready: 'grey', applied: 'amber', sent: 'amber', approved: 'green', rejected: 'red' }
export const StatusChip = ({ status, lang, late }) => (
  <Chip tone={late ? 'red' : ST_TONE[status] || 'grey'}>{status ? t(`tr.st.${status}`, lang) : t('pca_notStarted', lang)}</Chip>
)

/** Language class so Kannada text picks up --font-kn. */
export const langCls = lang => (lang === 'kn' ? 'kn' : undefined)

const SEVA_SINDHU_DOCS = { income_certificate: /income/i, caste_certificate: /caste/i, death_certificate: /death/i, residence_certificate: /residence/i }
/** Seva Sindhu service that issues a missing certificate (same rule as the phone Apply screen). */
export const findService = (schemes, scheme, type) =>
  schemes.find(s => s.id !== scheme.id && s.id === type.replace(/_/g, '-')) ||
  (SEVA_SINDHU_DOCS[type] && schemes.find(s => s.id !== scheme.id && s.category === 'certificate' && SEVA_SINDHU_DOCS[type].test(s.name + ' ' + s.id))) || null
