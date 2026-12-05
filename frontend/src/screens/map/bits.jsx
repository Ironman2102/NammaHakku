// Owner: A-MapUI. Small shared pieces for /map.
import { LANGS } from '../../i18n/index.js'

export function LangSwitch({ lang, setLang, tr }) {
  return (
    <div className="dm-lang" role="group" aria-label={tr('dm_lang')}>
      {LANGS.map(l => (
        <button key={l.code} className={l.code === lang ? 'on' : ''} aria-pressed={l.code === lang} onClick={() => setLang(l.code)} lang={l.code}>
          {l.code === 'en' ? 'EN' : l.label}
        </button>
      ))}
    </div>
  )
}

export function WalletBanner({ ctx, tr, onReady, onOne, compact }) {
  const { match, held } = ctx
  const nReady = match.ready.length, nOne = match.oneAway.length
  const hasDocs = held.size > 1
  return (
    <div className={'dm-wallet' + (compact ? ' compact' : '')}>
      <div className="dm-wallet-docs" aria-hidden="true">
        {[...held].slice(0, 6).map(k => <span key={k} title={ctx.docLabel(k)}>{ctx.docIcon(k)}</span>)}
      </div>
      {hasDocs ? (
        <p>
          {tr('dm_wallet_a')}{' '}
          <button className="dm-wallet-n" onClick={onReady}>{tr('dm_wallet_services', { n: nReady })}</button>
          <br />
          <button className="dm-wallet-one" onClick={onOne}>{tr('dm_wallet_b', { n: nOne })}</button>
        </p>
      ) : <p>{tr('dm_wallet_none')}</p>}
      <a className="dm-wallet-add" href="/wallet" aria-label={tr('dm_wallet_add')} title={tr('dm_wallet_add')}>{compact ? '+' : '+ ' + tr('dm_wallet_add')}</a>
    </div>
  )
}

export function DocChips({ ctx, tr, docs, max = 99, missingFocus }) {
  const list = ['aadhaar', ...(docs || []).filter(d => d !== 'aadhaar')]
  const shown = list.slice(0, max)
  return (
    <span className="dm-chips">
      {shown.map(d => {
        const neutral = d === 'other'
        const ok = ctx.held.has(d)
        return (
          <span key={d} className={'dm-chip ' + (neutral ? 'neutral' : ok ? 'ok' : 'miss') + (missingFocus === d ? ' focus' : '')}
            title={neutral ? '' : ok ? tr('dm_held') : tr('dm_missing')}>
            <span aria-hidden="true">{neutral ? '•' : ok ? '✅' : '⚠️'}</span> {ctx.docLabel(d)}
          </span>
        )
      })}
      {list.length > shown.length && <span className="dm-chip more">+{list.length - shown.length}</span>}
    </span>
  )
}
