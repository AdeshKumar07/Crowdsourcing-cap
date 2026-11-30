import { useCallback, useEffect, useState } from 'react'
import { fetchMonitoringOverview, type MonitoringOverview } from '../../api'

function statusClass(status: string): string {
  if (status === 'ok') return 'status status-approved'
  if (status === 'degraded' || status === 'unconfigured') return 'status'
  return 'status notice error'
}

export function SystemMonitoringDashboard({ token }: { token: string }) {
  const [data, setData] = useState<MonitoringOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchMonitoringOverview(token)
      setData(res.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load monitoring overview.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <section className="gov-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">PLATFORM OPERATIONS</p>
          <h2>System Monitoring &amp; Health</h2>
        </div>
        <div className="detail-actions">
          <button type="button" className="action-btn" onClick={() => void load()} disabled={loading}>
            {loading ? 'Checking…' : 'Refresh health'}
          </button>
        </div>
      </div>

      {error && <div className="notice error">{error}</div>}

      {loading && !data ? (
        <div className="loading">Checking platform health and metrics…</div>
      ) : data ? (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <span>OVERALL PLATFORM</span>
              <strong>{data.overallStatus.toUpperCase()}</strong>
            </div>
            <div className="stat-card">
              <span>FRONTEND SPA</span>
              <strong>OK</strong>
            </div>
            <div className="stat-card">
              <span>BACKEND API</span>
              <strong>{data.services.backend.toUpperCase()}</strong>
            </div>
            <div className="stat-card">
              <span>SUPABASE DB</span>
              <strong>{data.services.database.toUpperCase()}</strong>
            </div>
            <div className="stat-card">
              <span>AI SERVICE</span>
              <strong>{data.services.aiService.toUpperCase()}</strong>
            </div>
          </div>

          <div className="stats-grid">
            <div className="stat-card">
              <span>STORAGE</span>
              <strong>{data.services.storage.toUpperCase()}</strong>
            </div>
            <div className="stat-card">
              <span>TOTAL REQUESTS</span>
              <strong>{data.metrics.http.totalRequests}</strong>
            </div>
            <div className="stat-card">
              <span>API ERROR RATE</span>
              <strong>{(data.metrics.http.errorRate * 100).toFixed(1)}%</strong>
            </div>
            <div className="stat-card">
              <span>AVG RESPONSE</span>
              <strong>{data.metrics.http.avgResponseMs} ms</strong>
            </div>
            <div className="stat-card">
              <span>UPTIME</span>
              <strong>{data.metrics.uptimeSeconds}s</strong>
            </div>
          </div>

          <p className="tiny muted">
            Last health check: {new Date(data.checkedAt).toLocaleString()} · Slow requests (&ge;1s):{' '}
            {data.metrics.http.slowRequests} · Requests/min: {data.metrics.http.requestsLastMinute}
          </p>

          <div className="charts-grid">
            <div className="chart-card">
              <h4>Dependency &amp; Pool Metrics</h4>
              <ul className="attachment-list">
                <li>
                  <span>DB Pool (total / idle / waiting)</span>
                  <strong>
                    {data.metrics.database.pool
                      ? `${data.metrics.database.pool.totalCount} / ${data.metrics.database.pool.idleCount} / ${data.metrics.database.pool.waitingCount}`
                      : 'Not available'}
                  </strong>
                </li>
                <li>
                  <span>DB Last Query Duration</span>
                  <strong>
                    {data.metrics.database.lastQueryDurationMs !== null
                      ? `${data.metrics.database.lastQueryDurationMs} ms`
                      : 'Not available'}
                  </strong>
                </li>
                <li>
                  <span>DB Probes (total / failed)</span>
                  <strong>
                    {data.metrics.database.queryCount} / {data.metrics.database.failedCount}
                  </strong>
                </li>
                <li>
                  <span>AI Calls (ok / failed / timeouts)</span>
                  <strong>
                    {data.metrics.ai.successCount} / {data.metrics.ai.failureCount} / {data.metrics.ai.timeoutCount}
                  </strong>
                </li>
                <li>
                  <span>AI Avg Processing</span>
                  <strong>
                    {data.metrics.ai.requestCount > 0 ? `${data.metrics.ai.avgDurationMs} ms` : 'Not available'}
                  </strong>
                </li>
                <li>
                  <span>Storage Bucket</span>
                  <strong>{data.metrics.storage.configured ? data.metrics.storage.bucket ?? 'Configured' : 'Not available'}</strong>
                </li>
              </ul>
            </div>

            <div className="chart-card">
              <h4>HTTP Status Breakdown</h4>
              <ul className="attachment-list">
                <li>
                  <span>2xx Success</span>
                  <strong>{data.metrics.http.statusClasses['2xx']}</strong>
                </li>
                <li>
                  <span>3xx Redirect</span>
                  <strong>{data.metrics.http.statusClasses['3xx']}</strong>
                </li>
                <li>
                  <span>4xx Client Errors</span>
                  <strong>{data.metrics.http.statusClasses['4xx']}</strong>
                </li>
                <li>
                  <span>5xx Server Errors</span>
                  <strong>{data.metrics.http.statusClasses['5xx']}</strong>
                </li>
              </ul>
            </div>
          </div>

          <div className="charts-grid">
            <div className="chart-card">
              <h4>Recent System Events &amp; Alerts</h4>
              {data.metrics.recentAlerts.length > 0 && (
                <div className="notice error">
                  Active Alerts: {data.metrics.recentAlerts.map((a) => `${a.key} (${a.occurrences}x)`).join(', ')}
                </div>
              )}
              {data.metrics.recentEvents.length === 0 ? (
                <p className="muted">No recent operational events recorded.</p>
              ) : (
                <ul className="attachment-list">
                  {data.metrics.recentEvents.slice(0, 10).map((ev, idx) => (
                    <li key={`${ev.timestamp}-${idx}`}>
                      <span className={statusClass(ev.level === 'ERROR' ? 'unavailable' : ev.level === 'WARN' ? 'degraded' : 'ok')}>
                        {ev.level}
                      </span>
                      <span>{ev.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="chart-card">
              <h4>Recent Service Errors</h4>
              {data.metrics.recentErrors.length === 0 ? (
                <p className="muted">No service errors recorded since startup.</p>
              ) : (
                <ul className="attachment-list">
                  {data.metrics.recentErrors.slice(0, 10).map((errItem, idx) => (
                    <li key={`${errItem.timestamp}-${idx}`}>
                      <span>
                        {errItem.status} {errItem.method} {errItem.path}
                      </span>
                      <span>{errItem.requestId ? errItem.requestId.slice(0, 8) : '—'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      ) : null}
    </section>
  )
}
