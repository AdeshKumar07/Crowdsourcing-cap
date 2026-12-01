import { useCallback, useEffect, useState } from 'react'
import {
  createAdminCategory,
  fetchAdminCategories,
  updateAdminCategory,
  type AdminCategoryItem,
} from '../../api'
import { DashboardPageHeader, ErrorState, LoadingState } from '../dashboard/DashboardWidgets'

export function AdminCategoriesPanel({
  token,
  onCategoriesChanged,
}: {
  token: string
  onCategoriesChanged?: () => void
}) {
  const [categories, setCategories] = useState<AdminCategoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchAdminCategories(token)
      setCategories(res.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load categories.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const res = await createAdminCategory(token, {
        name: name.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
      })
      setCategories((prev) => [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)))
      setName('')
      setDescription('')
      setNotice(`Created category "${res.data.name}".`)
      onCategoriesChanged?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create category.')
    } finally {
      setBusy(false)
    }
  }

  async function toggleActive(item: AdminCategoryItem) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const res = await updateAdminCategory(token, item.id, { isActive: !item.isActive })
      setCategories((prev) => prev.map((c) => (c.id === item.id ? res.data : c)))
      setNotice(`${res.data.name} is now ${res.data.isActive ? 'active' : 'inactive'}.`)
      onCategoriesChanged?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update category.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState message="Loading challenge categories…" />

  return (
    <section className="db-overview">
      <DashboardPageHeader
        eyebrow="TAXONOMY GOVERNANCE"
        title="Challenge Category Management"
        subtitle="Create new societal challenge categories and control which categories are active for submissions."
        actions={
          <button type="button" className="action-btn" onClick={() => void load()}>
            Refresh
          </button>
        }
      />

      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {notice && <div className="notice success">{notice}</div>}

      <form onSubmit={handleCreate} className="chart-card" style={{ marginBottom: '1rem' }}>
        <h3 style={{ marginTop: 0 }}>Add New Category</h3>
        <div className="filters">
          <input
            required
            placeholder="Category name (e.g., Rural Digital Access)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            placeholder="Optional short description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <button type="submit" className="action-btn approve" disabled={busy}>
            {busy ? 'Saving…' : 'Add Category'}
          </button>
        </div>
      </form>

      <div className="chart-card db-table-wrap">
        <table className="db-table">
          <thead>
            <tr>
              <th>Category ({categories.length})</th>
              <th>Slug</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => (
              <tr key={cat.id}>
                <td>
                  <strong>{cat.name}</strong>
                  {cat.description && <div className="tiny muted">{cat.description}</div>}
                </td>
                <td className="tiny muted">{cat.slug}</td>
                <td>
                  <span className={`status ${cat.isActive ? 'status-approved' : ''}`}>
                    {cat.isActive ? 'ACTIVE' : 'INACTIVE'}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="action-btn"
                    disabled={busy}
                    onClick={() => void toggleActive(cat)}
                  >
                    {cat.isActive ? 'Disable' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
