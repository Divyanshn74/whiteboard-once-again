import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import boardApi from '../api/boardApi'
import Navbar from '../components/Navbar'
import WhiteboardComponent from '../components/WhiteboardComponent'

/**
 * Whiteboard page — fetches a single board by route param id and renders the
 * Sprint 3 editor (floating toolbar + real-time canvas) inside a full-height
 * layout.
 *
 * Loading / not-found / error states are handled before mounting the editor so
 * the Fabric canvas always has a valid `board` prop.
 *
 * A compact top bar shows the board title + the board id (so the owner can
 * copy it and share it with a collaborator for the concurrency test). It is
 * kept thin so it doesn't compete with the floating left toolbar.
 */
export default function Whiteboard() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [board, setBoard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    boardApi
      .get(id)
      .then((data) => {
        if (!cancelled) setBoard(data)
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              err.response?.data?.error ||
              (err.response?.status === 404
                ? 'Board not found.'
                : 'Failed to load board.')
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const copyBoardId = async () => {
    if (!board) return
    try {
      await navigator.clipboard.writeText(board.id)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard may be blocked; ignore silently
    }
  }

  return (
    <div className="flex h-screen flex-col bg-slate-50">
      <Navbar onBack={() => navigate('/dashboard')} />

      {/* Slim board title bar with a copyable board id for collaboration. */}
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-2">
        {board ? (
          <>
            <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Board
            </span>
            <h1 className="truncate text-base font-semibold text-slate-800">
              {board.title}
            </h1>
            <button
              type="button"
              onClick={copyBoardId}
              title="Copy board id to share for live collaboration"
              className="ml-1 flex items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 font-mono text-[11px] text-slate-500 transition hover:border-brand-300 hover:text-brand-700"
            >
              {board.id.slice(0, 8)}…
              <span className="font-sans">
                {copied ? 'Copied!' : 'Copy id'}
              </span>
            </button>
          </>
        ) : (
          <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
        )}
      </div>

      <div className="flex-1 overflow-hidden">
        {loading ? (
          <div className="flex h-full items-center justify-center text-slate-500">
            Loading board…
          </div>
        ) : error ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
            <p className="text-sm text-red-600">{error}</p>
            <button
              onClick={() => navigate('/dashboard')}
              className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Back to dashboard
            </button>
          </div>
        ) : board ? (
          <WhiteboardComponent board={board} />
        ) : null}
      </div>
    </div>
  )
}
