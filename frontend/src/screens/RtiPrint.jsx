// Owner: A7. /rti/print – browser print-to-PDF (keeps Kannada correct).
// Page 1: English letter + signature/thumb box. Page 2: office copy (get it stamped). Page 3: cut-out envelope label + "show this to someone".
import Layout from '../components/Layout.jsx'
import { Button } from '../components/ui.jsx'
import { useStore } from '../lib/store.js'
import { fill } from '../lib/privacy.js'
import { t } from '../i18n/index.js'
import { NoRti, pioLines, rtiProfile, isBpl } from './RtiResult.jsx'

const CSS = `
.rti-pages { display: flex; flex-direction: column; gap: 18px; }
.rti-page { background: #fff; color: #111; width: 100%; max-width: 794px; margin: 0 auto; box-sizing: border-box;
  padding: 36px 40px; box-shadow: 0 2px 12px color-mix(in srgb, var(--wada-black) 12%, transparent); border-radius: 4px; position: relative;
  font-family: Georgia, "Times New Roman", serif; font-size: 13.5px; line-height: 1.55; }
.rti-page .kn { font-family: "Noto Sans Kannada", "Nirmala UI", sans-serif; }
.rti-letter { white-space: pre-wrap; margin: 0; font: inherit; }
.rti-sign { display: flex; align-items: center; gap: 14px; margin: 18px 0 6px; }
.rti-sign .box { width: 220px; height: 86px; border: 2.5px dashed var(--accent); border-radius: 8px; display: flex; align-items: flex-end;
  justify-content: center; font-size: 11px; color: var(--warning-ink); padding-bottom: 6px; box-sizing: border-box; font-family: system-ui, sans-serif; }
.rti-sign .arrow { font-size: 34px; color: var(--accent); }
.rti-banner { border: 2px solid var(--ink); background: var(--accent-soft); padding: 8px 12px; font-weight: 700; font-family: system-ui, sans-serif;
  font-size: 13px; margin-bottom: 18px; border-radius: 4px; }
.rti-stamp { position: absolute; right: 40px; top: 90px; width: 150px; height: 110px; border: 2px dashed var(--muted); border-radius: 50%;
  display: flex; align-items: center; justify-content: center; text-align: center; font-size: 11px; color: var(--muted); font-family: system-ui, sans-serif; }
.rti-label { border: 2.5px dashed #111; padding: 22px 26px; font-size: 18px; line-height: 1.5; position: relative; margin-top: 10px; }
.rti-label .scissor { position: absolute; top: -16px; left: 14px; background: #fff; padding: 0 6px; font-size: 20px; }
.rti-label .to { font-size: 20px; font-weight: 700; }
.rti-from { margin-top: 18px; font-size: 14px; border-top: 1px solid var(--border-strong); padding-top: 10px; }
.rti-help { margin-top: 28px; border: 2px solid var(--success); border-radius: 8px; padding: 14px 16px; font-family: system-ui, sans-serif; font-size: 14px; }
.rti-tip { font-family: system-ui, sans-serif; font-size: 12px; color: var(--muted); margin-top: 6px; }
@media print {
  @page { size: A4; margin: 14mm; }
  .rti-noprint, .app-header { display: none !important; }
  .rti-pages { gap: 0; }
  .rti-page { box-shadow: none; padding: 0; max-width: none; border-radius: 0; break-after: page; page-break-after: always; }
  .rti-page:last-child { break-after: auto; page-break-after: auto; }
  .rti-stamp { right: 0; top: 40px; }
}`

function LetterBody({ text }) {
  const i = text.search(/Signature \/ thumb impression/)
  const head = i >= 0 ? text.slice(0, i).trimEnd() : text
  const tail = i >= 0 ? text.slice(i) : ''
  return (
    <>
      <pre className="rti-letter">{head}</pre>
      <div className="rti-sign">
        <div className="box">✍️ / 👍&nbsp; {t('rti_sign_here', 'en')}</div>
        <div className="arrow">⬅</div>
        <div className="kn" style={{ fontSize: 13, color: 'var(--warning-ink)' }}>{t('rti_sign_here', 'kn')}</div>
      </div>
      {tail && <pre className="rti-letter">{tail}</pre>}
    </>
  )
}

export default function RtiPrint() {
  const [state] = useStore()
  const rti = state.rti
  if (!rti?.draft) return <NoRti />
  const d = rti.draft
  const p = rtiProfile(state, rti)
  const bpl = isBpl(p, d)
  const letter = fill(d.letter_en, p)
  const to = pioLines(d)
  const ui = state.lang || 'kn'
  const help = (lang) => [t('rti_help_post', lang), to.join(', ') + '.', t(bpl ? 'rti_help_bpl' : 'rti_help_fee', lang), t('rti_help_receipt', lang)].join(' ')

  return (
    <Layout title={t('rti_print', ui)}>
      <style>{CSS}</style>
      <div className="rti-noprint stack" style={{ marginBottom: 16 }}>
        <Button big className="btn-block" onClick={() => window.print()}>🖨️ {t('rti_print_btn', ui)}</Button>
        <p className="muted small center" style={{ margin: 0 }}>{t('rti_print_tip', ui)}</p>
      </div>

      <div className="rti-pages">
        <section className="rti-page">
          <LetterBody text={letter} />
        </section>

        <section className="rti-page">
          <div className="rti-banner">
            {t('rti_office_copy', 'en')}<br /><span className="kn" style={{ fontWeight: 600 }}>{t('rti_office_copy', 'kn')}</span>
          </div>
          <div className="rti-stamp">{t('rti_stamp', 'en')}<br />{t('rti_stamp', 'kn')}</div>
          <LetterBody text={letter} />
        </section>

        <section className="rti-page">
          <div className="rti-tip">✂ {t('rti_cut', 'en')} · <span className="kn">{t('rti_cut', 'kn')}</span></div>
          <div className="rti-label">
            <span className="scissor">✂</span>
            <div style={{ fontSize: 14, color: 'var(--muted)' }}>To,</div>
            <div className="to">{to.map((l, i) => <div key={i}>{l}{i < to.length - 1 ? ',' : ''}</div>)}</div>
            <div style={{ marginTop: 10, fontWeight: 700, fontSize: 15 }}>RTI APPLICATION – SPEED POST</div>
            <div className="rti-from">
              <b>From:</b> {p.name || '________________'}<br />
              {p.address || '______________________________'}<br />
              {p.mobile ? 'Ph: ' + p.mobile : ''}
            </div>
          </div>

          <div className="rti-help">
            <div style={{ fontWeight: 700, marginBottom: 6 }}>👥 Show this to someone · <span className="kn">{t('rti_s_show', 'kn')}</span></div>
            <p className="kn" style={{ margin: '0 0 8px', fontSize: 15 }}>{help('kn')}</p>
            <p style={{ margin: 0 }}>{help('en')}</p>
          </div>
          {d.is_central && <p className="rti-tip">🌐 Central government office – can also be filed online at rtionline.gov.in</p>}
        </section>
      </div>
    </Layout>
  )
}
