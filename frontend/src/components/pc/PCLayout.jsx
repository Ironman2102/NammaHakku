// STUB (manager) – A-PCShell replaces with the real PC app shell. Props are the contract.
export default function PCLayout({ title, subtitle, actions, aside, children }) {
  return (
    <div className="full-bleed" style={{ minHeight: '100vh', padding: 32 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}><div><h1>{title}</h1>{subtitle ? <p className="muted">{subtitle}</p> : null}</div><div>{actions}</div></header>
      <div style={{ display: 'grid', gridTemplateColumns: aside ? '1fr 360px' : '1fr', gap: 24 }}><main>{children}</main>{aside ? <aside>{aside}</aside> : null}</div>
    </div>
  )
}
