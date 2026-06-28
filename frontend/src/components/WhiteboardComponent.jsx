import { useEffect, useRef, useState, useCallback } from 'react'
import { fabric } from 'fabric'
import boardApi from '../api/boardApi'
import Toolbar from './Toolbar'

/**
 * WhiteboardComponent
 * -------------------
 * Owns a single fabric.Canvas instance and wires it to the toolbar + the
 * backend persistence layer.
 *
 * Lifecycle / data flow:
 *   1. On mount, a fabric.Canvas is created on the <canvas> ref.
 *   2. The board's existing canvasState (if any) is loaded via
 *      canvas.loadFromJSON() inside a useEffect.
 *   3. The toolbar lets the user add Rect / Circle / Text objects.
 *   4. "Save" serialises the canvas with canvas.toJSON() and sends a PUT
 *      /api/boards/:id request with { title, canvasState }.
 *
 * Fabric.js v5 is used. The serialised state is a JSON string, which matches
 * the backend's `canvasState` field (a String column in MongoDB).
 */
export default function WhiteboardComponent({ board }) {
  const canvasEl = useRef(null)
  const canvasRef = useRef(null) // the fabric.Canvas instance (mutable, not reactive)
  const [activeTool, setActiveTool] = useState('select')
  const [fill, setFill] = useState('#3b82f6')
  const [saving, setSaving] = useState(false)
  const [lastSavedAt, setLastSavedAt] = useState(null)
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' })

  /* ------------------------------------------------------------------ *
   * 1. Initialise the fabric.Canvas once on mount.
   * ------------------------------------------------------------------ */
  useEffect(() => {
    if (!canvasEl.current) return

    const canvas = new fabric.Canvas(canvasEl.current, {
      backgroundColor: '#ffffff',
      selection: true,
      preserveObjectStacking: true,
    })
    canvasRef.current = canvas

    // Responsive sizing — fit the available container width.
    const resize = () => {
      const parent = canvasEl.current.parentElement
      const width = parent ? parent.clientWidth : 800
      canvas.setDimensions({ width, height: 600 })
      canvas.renderAll()
    }
    resize()
    window.addEventListener('resize', resize)

    // When fill color changes, apply it to the currently selected object too.
    const applyFillToSelection = () => {
      const active = canvas.getActiveObject()
      if (active && active.type !== 'i-text' && active.type !== 'text') {
        active.set('fill', fill)
        canvas.renderAll()
      }
    }
    canvas.on('selection:created', applyFillToSelection)
    canvas.on('selection:updated', applyFillToSelection)

    return () => {
      window.removeEventListener('resize', resize)
      canvas.dispose()
      canvasRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ------------------------------------------------------------------ *
   * 2. Load existing state via canvas.loadFromJSON() whenever the
   *    board's canvasState changes (e.g. after the parent fetches it).
   * ------------------------------------------------------------------ */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !board) return

    const raw = board.canvasState
    // Empty / "{}" / null means a fresh board — nothing to load.
    if (!raw || raw === '{}' || raw === 'null') return

    try {
      const json = typeof raw === 'string' ? JSON.parse(raw) : raw
      canvas.loadFromJSON(json, () => {
        canvas.renderAll()
      })
    } catch (err) {
      // If the stored state is somehow corrupt, don't crash the editor.
      console.warn('Failed to load canvas state:', err)
      setStatusMsg({
        type: 'warn',
        text: 'Saved canvas state could not be loaded — starting fresh.',
      })
    }
  }, [board])

  /* ------------------------------------------------------------------ *
   * 3. Shape helpers — add Rect / Circle / Text to the active canvas.
   *    Objects are placed near the centre with a small random offset so
   *    repeated clicks don't stack perfectly on top of each other.
   * ------------------------------------------------------------------ */
  const addObject = useCallback((obj) => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.add(obj)
    canvas.setActiveObject(obj)
    canvas.renderAll()
  }, [])

  const addRect = useCallback(() => {
    const offset = Math.floor(Math.random() * 60)
    const rect = new fabric.Rect({
      left: 120 + offset,
      top: 100 + offset,
      width: 120,
      height: 80,
      fill,
      stroke: '#1e293b',
      strokeWidth: 1,
      cornerColor: '#2563eb',
      transparentCorners: false,
    })
    addObject(rect)
  }, [fill, addObject])

  const addCircle = useCallback(() => {
    const offset = Math.floor(Math.random() * 60)
    const circle = new fabric.Circle({
      left: 140 + offset,
      top: 120 + offset,
      radius: 50,
      fill,
      stroke: '#1e293b',
      strokeWidth: 1,
      cornerColor: '#2563eb',
      transparentCorners: false,
    })
    addObject(circle)
  }, [fill, addObject])

  const addText = useCallback(() => {
    const offset = Math.floor(Math.random() * 60)
    const text = new fabric.IText('Double-click to edit', {
      left: 140 + offset,
      top: 140 + offset,
      fontFamily: 'Inter, sans-serif',
      fontSize: 20,
      fill: '#1e293b',
      cornerColor: '#2563eb',
      transparentCorners: false,
    })
    addObject(text)
  }, [addObject])

  /* ------------------------------------------------------------------ *
   * 4. Object / canvas actions.
   * ------------------------------------------------------------------ */
  const deleteSelected = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const active = canvas.getActiveObjects()
    if (!active.length) return
    active.forEach((obj) => canvas.remove(obj))
    canvas.discardActiveObject()
    canvas.renderAll()
  }, [])

  const clearAll = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.clear()
    canvas.backgroundColor = '#ffffff'
    canvas.renderAll()
  }, [])

  /* ------------------------------------------------------------------ *
   * 5. Save — serialise with canvas.toJSON() and PUT to the backend.
   * ------------------------------------------------------------------ */
  const handleSave = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas || !board) return

    setSaving(true)
    setStatusMsg({ type: '', text: '' })
    try {
      // canvas.toJSON() returns a JS object; the backend expects a string.
      const json = canvas.toJSON()
      const canvasState = JSON.stringify(json)

      const updated = await boardApi.update(board.id, {
        title: board.title,
        canvasState,
      })

      setLastSavedAt(
        new Date(updated.updatedAt || Date.now()).toLocaleTimeString()
      )
      setStatusMsg({
        type: 'success',
        text: 'Board saved successfully.',
      })
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text:
          err.response?.data?.message ||
          err.response?.data?.error ||
          'Failed to save board.',
      })
    } finally {
      setSaving(false)
    }
  }, [board])

  // Keyboard shortcut: Delete/Backspace removes the selected object (but
  // not while editing text, to avoid clobbering the text caret).
  useEffect(() => {
    const handleKey = (e) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const active = canvas.getActiveObject()
      if (!active) return
      // Don't hijack typing inside a text object.
      if (active.isEditing) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        deleteSelected()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [deleteSelected])

  const statusStyles = {
    success: 'border-green-200 bg-green-50 text-green-700',
    error: 'border-red-200 bg-red-50 text-red-700',
    warn: 'border-amber-200 bg-amber-50 text-amber-700',
  }

  return (
    <div className="flex h-full flex-col">
      <Toolbar
        activeTool={activeTool}
        setActiveTool={setActiveTool}
        onAddRect={addRect}
        onAddCircle={addCircle}
        onAddText={addText}
        onDeleteSelected={deleteSelected}
        onClearAll={clearAll}
        onSave={handleSave}
        fill={fill}
        setFill={setFill}
        saving={saving}
        lastSavedAt={lastSavedAt}
      />

      {/* Status line */}
      {statusMsg.text && (
        <div
          className={`mx-4 mt-2 rounded-md border px-3 py-2 text-sm ${
            statusStyles[statusMsg.type] || statusStyles.success
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Canvas surface */}
      <div className="relative flex-1 overflow-auto bg-slate-100 p-4">
        <div className="mx-auto inline-block rounded-lg bg-white shadow">
          <canvas ref={canvasEl} />
        </div>
      </div>

      {/* Hint footer */}
      <div className="border-t border-slate-200 bg-white px-4 py-2 text-xs text-slate-400">
        Tip: click a tool to add a shape, then drag to move it. Double-click
        text to edit. Press Delete to remove the selected object. Click{' '}
        <span className="font-medium text-brand-600">Save</span> to persist to
        the server.
      </div>
    </div>
  )
}
