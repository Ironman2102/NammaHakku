// Owner: A3. Stable API (see CONTRACT.md) – do not change props.
export const Button = ({ variant = 'primary', big, className = '', type = 'button', children, ...p }) => (
  <button type={type} className={`btn btn-${variant}${big ? ' btn-big' : ''}${className ? ' ' + className : ''}`} {...p}>{children}</button>
)

export const Card = ({ tone, className = '', children, ...p }) => (
  <div className={`card${tone ? ' card-' + tone : ''}${className ? ' ' + className : ''}`} {...p}>{children}</div>
)

const CHIP_DOT = { green: '●', amber: '●', red: '●', grey: '○' }
export const Chip = ({ tone = 'grey', children }) => (
  <span className={`chip chip-${tone}`}><span aria-hidden="true" style={{ fontSize: '.7em' }}>{CHIP_DOT[tone] || '●'}</span>{children}</span>
)

export const BigNumber = ({ value, label }) => (
  <div className="big-number" role="status">
    <div className="value">{value}</div>
    {label ? <div className="label">{label}</div> : null}
  </div>
)

export const Field = ({ label, value, onChange, tag, type = 'text', ...p }) => (
  <label className="field">
    <span className="field-label"><span>{label}</span>{tag ? <em className="field-tag">{tag}</em> : null}</span>
    <input type={type} value={value ?? ''} onChange={e => onChange?.(e.target.value)} {...p} />
  </label>
)

export const Spinner = () => <div className="spinner" role="status" aria-label="loading" />

export const Steps = ({ current = 1, total = 1 }) => (
  <div className="steps" aria-label={`Step ${current} of ${total}`}>
    {Array.from({ length: total }, (_, i) => (
      <span key={i} className={`dot${i + 1 < current ? ' done' : ''}${i + 1 === current ? ' current' : ''}`} />
    ))}
    <span className="steps-label">{current}/{total}</span>
  </div>
)
