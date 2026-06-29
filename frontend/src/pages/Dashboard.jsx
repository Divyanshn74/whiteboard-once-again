import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import boardApi from '../api/boardApi'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/AuthContext'

/**
 * Dashboard — lists the authenticated user's boards and lets them create
 * new ones. Clicking a board navigates to the whiteboard editor.
 *
 * BoardResponse shape (from backend):
 *   { id, ownerId, title, canvasState, createdAt, updatedAt }
 */
export default function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [boards, setBoards] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // New-board form state
  const [newTitle, setNewTitle] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')

  // Join-by-id form state (Sprint 3 — collaboration / concurrency test).
  const [joinId, setJoinId] = useState('')
  const [joinError, setJoinError] = useState('')

  const loadBoards = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await boardApi.list()
      setBoards(data)
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          'Failed to load boards.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBoards()
  }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    const title = newTitle.trim()
    if (!title) {
      setCreateError('Please enter a board title.')
      return
    }
    setCreating(true)
    setCreateError('')
    try {
      const created = await boardApi.create({ title })
      setBoards((prev) => [created, ...prev])
      setNewTitle('')
    } catch (err) {
      setCreateError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          'Failed to create board.'
      )
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this board? This cannot be undone.')) return
    try {
      await boardApi.remove(id)
      setBoards((prev) => prev.filter((b) => b.id !== id))
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          'Failed to delete board.'
      )
    }
  }

  // Join a board by id (Sprint 3 — lets a second user collaborate on the same
  // board for the concurrency test). The backend now allows any authenticated
  // user to open a board by id.
  const handleJoin = async (e) => {
    e.preventDefault()
    const id = joinId.trim()
    if (!id) {
      setJoinError('Paste a board id to join.')
      return
    }
    setJoinError('')
    try {
      // Verify the board exists & is accessible, then navigate.
      await boardApi.get(id)
      navigate(`/board/${id}`)
    } catch (err) {
      setJoinError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          (err.response?.status === 404
            ? 'Board not found.'
            : 'Failed to join board.')
      )
    }
  }

  const formatDate = (iso) => {
    if (!iso) return '—'
    try {
      return new Date(iso).toLocaleString()
    } catch {
      return '—'
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-800">
            Welcome back{user ? `, ${user.username}` : ''} 👋
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create a new board or open an existing one to start drawing.
          </p>
        </div>

        {/* Create board card */}
        <section className="mb-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Create a new board
          </h2>
          <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => {
                setNewTitle(e.target.value)
                setCreateError('')
              }}
              placeholder="Board title (e.g. Sprint Planning)"
              maxLength={120}
              className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
            <button
              type="submit"
              disabled={creating}
              className="rounded-md bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating ? 'Creating…' : '+ New Board'}
            </button>
          </form>
          {createError && (
            <p className="mt-2 text-xs text-red-600">{createError}</p>
          )}

          {/* Join a board by id — Sprint 3 collaboration entry point. */}
          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Join a board (collaborate)
            </h3>
            <form onSubmit={handleJoin} className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={joinId}
                onChange={(e) => {
                  setJoinId(e.target.value)
                  setJoinError('')
                }}
                placeholder="Paste a board id to join a live session…"
                className="flex-1 rounded-md border border-slate-300 px-3 py-2 font-mono text-xs shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
              <button
                type="submit"
                className="rounded-md border border-brand-200 bg-brand-50 px-5 py-2 text-sm font-semibold text-brand-700 transition hover:bg-brand-100 focus:outline-none focus:ring-2 focus:ring-brand-200"
              >
                Join
              </button>
            </form>
            {joinError && (
              <p className="mt-2 text-xs text-red-600">{joinError}</p>
            )}
            <p className="mt-1.5 text-[11px] text-slate-400">
              Tip: the board owner can copy a board id from the editor's
              top-right menu and share it with a teammate to draw together in
              real time.
            </p>
          </div>
        </section>

        {/* Boards list */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Your boards ({boards.length})
            </h2>
            <button
              onClick={loadBoards}
              className="text-sm font-medium text-brand-600 hover:text-brand-700"
            >
              ↻ Refresh
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-500 shadow-sm">
              Loading boards…
            </div>
          ) : boards.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm">
              <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                </svg>
              </div>
              <p className="text-sm text-slate-500">
                No boards yet. Create your first whiteboard above.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {boards.map((board) => (
                <div
                  key={board.id}
                  className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-300 hover:shadow-md"
                >
                  <button
                    onClick={() => navigate(`/board/${board.id}`)}
                    className="flex-1 text-left"
                  >
                    <h3 className="truncate text-base font-semibold text-slate-800 group-hover:text-brand-700">
                      {board.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Updated {formatDate(board.updatedAt)}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Created {formatDate(board.createdAt)}
                    </p>
                  </button>
                  <div className="mt-4 flex items-center gap-2">
                    <button
                      onClick={() => navigate(`/board/${board.id}`)}
                      className="flex-1 rounded-md bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700 transition hover:bg-brand-100"
                    >
                      Open
                    </button>
                    <button
                      onClick={() => handleDelete(board.id)}
                      className="rounded-md border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
