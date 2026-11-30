type Datum = { label: string; count: number }

const PALETTE = ['#183d32', '#5b7c57', '#8cac55', '#d8f276', '#7b602d', '#477150', '#9b3d32', '#63736c']

export function BarChart({ title, data }: { title: string; data: Datum[] }) {
  const max = Math.max(1, ...data.map((d) => d.count))
  return (
    <div className="chart-card">
      <h4>{title}</h4>
      {data.length === 0 ? (
        <p className="muted">No data recorded in this period.</p>
      ) : (
        <div className="bar-list">
          {data.map((d, idx) => (
            <div key={d.label} className="bar-row" title={`${d.label}: ${d.count}`}>
              <span className="bar-label">{d.label.replaceAll('_', ' ')}</span>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${Math.max(4, Math.round((d.count / max) * 100))}%`,
                    background: PALETTE[idx % PALETTE.length],
                  }}
                />
              </div>
              <span className="bar-val">{d.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function DonutChart({ title, data }: { title: string; data: Datum[] }) {
  const total = data.reduce((acc, d) => acc + d.count, 0)
  const radius = 38
  const circumference = 2 * Math.PI * radius
  let offset = 0

  return (
    <div className="chart-card">
      <h4>{title}</h4>
      {total === 0 ? (
        <p className="muted">No data recorded in this period.</p>
      ) : (
        <div className="donut-wrap">
          <svg viewBox="0 0 100 100" className="donut-svg" role="img" aria-label={title}>
            {data.map((d, idx) => {
              const frac = d.count / total
              const dash = frac * circumference
              const el = (
                <circle
                  key={d.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="transparent"
                  stroke={PALETTE[idx % PALETTE.length]}
                  strokeWidth="14"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-offset}
                >
                  <title>{`${d.label.replaceAll('_', ' ')}: ${d.count}`}</title>
                </circle>
              )
              offset += dash
              return el
            })}
            <text x="50" y="54" textAnchor="middle" fontSize="14" fontWeight="700" fill="#183d32">
              {total}
            </text>
          </svg>
          <ul className="donut-legend">
            {data.map((d, idx) => (
              <li key={d.label}>
                <i style={{ background: PALETTE[idx % PALETTE.length] }} />
                <span>{d.label.replaceAll('_', ' ')}</span>
                <strong>{d.count}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function LineChart({ title, data }: { title: string; data: { date: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count))
  const width = 340
  const height = 110
  const pad = 12
  const points = data.map((d, idx) => {
    const x = data.length === 1 ? width / 2 : pad + (idx / (data.length - 1)) * (width - pad * 2)
    const y = height - pad - (d.count / max) * (height - pad * 2)
    return { x, y, ...d }
  })
  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ')

  return (
    <div className="chart-card">
      <h4>{title}</h4>
      {data.length === 0 ? (
        <p className="muted">No timeline records in this period.</p>
      ) : (
        <div>
          <svg viewBox={`0 0 ${width} ${height}`} className="line-svg" role="img" aria-label={title}>
            <polyline fill="none" stroke="#244b3a" strokeWidth="2.5" points={polyline} />
            {points.map((p) => (
              <circle key={p.date} cx={p.x} cy={p.y} r="3.5" fill="#8cac55">
                <title>{`${p.date}: ${p.count}`}</title>
              </circle>
            ))}
          </svg>
          <div className="line-axis">
            <span>{data[0]?.date}</span>
            <span>{data[data.length - 1]?.date}</span>
          </div>
        </div>
      )}
    </div>
  )
}
