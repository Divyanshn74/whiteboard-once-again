import { useState } from 'react'

/**
 * Toolbar — the whiteboard's control bar.
 *
 * It exposes the tools required by Sprint 2:
 *   - Select (default cursor / move+resize mode)
 *   - Rectangle   (adds a fabric.Rect)
 *   - Circle      (adds a fabric.Circle)
 *   - Text        (adds an editable fabric.IText)
 *   - Color picker (applies fill to newly added / selected objects)
 *   - Delete selected
 *   - Clear all
 *   - Save        (serialises canvas state and PUTs it to the backend)
 *
 * All shape-creation actions are delegated to callbacks passed from the
 * parent WhiteboardComponent, which owns the fabric.Canvas instance.
 *
 * The "active tool" is visual only — fabric selection is re-enabled on the
 * canvas when Select is active; shape tools add a single object then return
 * to Select mode (click-to-place is intentionally kept simple for Sprint 2).
 */
export default function Toolbar({
  activeTool,
  setActiveTool,
  onAddRect,
  onAddCircle,
  onAddText,
  onDeleteSelected,
  onClearAll,
  onSave,
  fill,
  setFill,
  saving,
  lastSavedAt,
}) {
  const [confirmClear, setConfirmClear] = useState(false)

  const tools = [
    { id: 'select', label: 'Select', icon: CursorIcon },
    { id: 'rect', label: 'Rectangle', icon: RectIcon, action: onAddRect },
    { id: 'circle', label: 'Circle', icon: CircleIcon, action: onAddCircle },
    { id: 'text', label: 'Text', icon: TextIcon, action: onAddText },
  ]

  const handleToolClick = (tool) => {
    setActiveTool(tool.id)
    if (tool.id !== 'select' && typeof tool.action === 'function') {
      tool.action()
      // After placing a shape, snap back to Select so the user can
      // immediately move/resize it.
      setActiveTool('select')
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-2 shadow-sm">
      {/* Shape / tool group */}
      <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
        {tools.map((tool) => {
          const Icon = tool.icon
          const isActive = activeTool === tool.id
          return (
            <button
              key={tool.id}
              type="button"
              title={tool.label}
              onClick={() => handleToolClick(tool)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-white text-brand-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="hidden sm:inline">{tool.label}</span>
            </button>
          )
        })}
      </div>

      <div className="hidden h-6 w-px bg-slate-200 sm:block" />

      {/* Color picker — applies to new + selected objects */}
      <div className="flex items-center gap-2">
        <label
          htmlFor="fill-color"
          className="text-xs font-medium text-slate-500"
        >
          Fill
        </label>
        <input
          id="fill-color"
          type="color"
          value={fill}
          onChange={(e) => setFill(e.target.value)}
          className="h-8 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
          title="Choose fill color"
        />
      </div>

      <div className="hidden h-6 w-px bg-slate-200 sm:block" />

      {/* Object actions */}
      <button
        type="button"
        title="Delete selected object"
        onClick={onDeleteSelected}
        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
      >
        <span className="hidden sm:inline">Delete</span>
        <span className="sm:hidden">🗑</span>
      </button>

      <button
        type="button"
        title="Clear the whole canvas"
        onClick={() => {
          if (confirmClear) {
            onClearAll()
            setConfirmClear(false)
          } else {
            setConfirmClear(true)
            // auto-reset the confirm state after 3s
            setTimeout(() => setConfirmClear(false), 3000)
          }
        }}
        className={`rounded-md border px-3 py-1.5 text-sm font-medium transition ${
          confirmClear
            ? 'border-red-400 bg-red-500 text-white hover:bg-red-600'
            : 'border-slate-300 text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-600'
        }`}
      >
        {confirmClear ? 'Confirm?' : 'Clear'}
      </button>

      {/* Save — pushed to the right */}
      <div className="ml-auto flex items-center gap-3">
        {lastSavedAt && (
          <span className="hidden text-xs text-slate-400 sm:inline">
            Saved {lastSavedAt}
          </span>
        )}
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-md bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? (
            <>
              <SpinnerIcon className="h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : (
            <>
              <SaveIcon className="h-4 w-4" />
              Save
            </>
          )}
        </button>
      </div>
    </div>
  )
}

/* ---------- inline SVG icons (no extra dependency) ---------- */

function CursorIcon(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 3l7 18 2.5-7.5L20 11 3 3z" />
    </svg>
  )
}

function RectIcon(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="4" y="5" width="16" height="14" rx="1" />
    </svg>
  )
}

function CircleIcon(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="8" />
    </svg>
  )
}

function TextIcon(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 6V4h16v2M9 20h6M12 4v16" />
    </svg>
  )
}

function SaveIcon(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <path d="M17 21v-8H7v8M7 3v5h8" />
    </svg>
  )
}

function SpinnerIcon(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  )
}
