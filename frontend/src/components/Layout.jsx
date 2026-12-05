export default function Layout({ title, children }) { return <div className="screen">{title ? <h2>{title}</h2> : null}{children}</div> }
