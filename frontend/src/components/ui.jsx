// Owner: A3. Minimal stubs matching CONTRACT.md so other screens compile now.
export const Button = ({ variant = 'primary', big, children, ...p }) => <button className={`btn btn-${variant}${big ? ' btn-big' : ''}`} {...p}>{children}</button>
export const Card = ({ tone, children, ...p }) => <div className={`card${tone ? ' card-' + tone : ''}`} {...p}>{children}</div>
export const Chip = ({ tone = 'grey', children }) => <span className={`chip chip-${tone}`}>{children}</span>
export const BigNumber = ({ value, label }) => <div className="big-number"><div>{value}</div><small>{label}</small></div>
export const Field = ({ label, value, onChange, tag, ...p }) => <label className="field"><span>{label}{tag ? <em> · {tag}</em> : null}</span><input value={value ?? ''} onChange={e => onChange?.(e.target.value)} {...p} /></label>
export const Spinner = () => <div className="spinner" aria-label="loading">…</div>
export const Steps = ({ current, total }) => <div className="steps">{current}/{total}</div>
