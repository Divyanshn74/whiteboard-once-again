import { useCallback, useEffect, useRef, useState } from 'react'
import { fabric } from 'fabric'
import boardApi from '../api/boardApi'
import { createBoardSocket } from '../api/wsClient'
import { createCanvasHistory } from '../utils/canvasHistory'
import FloatingToolbar from './FloatingToolbar'
import { SaveIcon, SpinnerIcon } from './icons'

/**
 * WhiteboardComponent (Sprint 3)
 * ------------------------------
 * Owns a single Fabric.js canvas and wires it to:
 *   1. the Figma-style FloatingToolbar (tools + contextual settings), and
 *   2. a STOMP WebSocket that broadcasts live deltas for multiplayer.
 *
 * Tools implemented: Hand/Pan, Pen (pen/highlighter/line/arrow),
 * Shape (rect/circle/triangle/diamond/star/line/arrow), Text, Image,
 * Eraser (precision / element), Undo, Redo.
 *
 * WebSocket event sync:
 *   - Fabric listeners: object:added, object:modified, object:moving,
 *     object:removed. Each emits a tiny delta payload via wsClient.send().
 *   - Inbound deltas are rendered through applyRemoteDelta(), which uses an
 *     `applyingRemote` guard so the rendering of remote changes does NOT
 *     re-trigger the outbound listeners — this is the loop-prevention
 *     mechanism. Additionally each outbound message carries a nonce; the
 *     sender ignores its own echoed messages.
 */

/* ----------------------------- defaults ------------------------------ */

const DEFAULT_SETTINGS = {
  pen: {
    mode: 'pen', // 'pen' | 'highlighter' | 'line' | 'arrow'
    stroke: '#1e293b',
    thickness: 4,
    opacity: 100,
    dashed: false,
    arrowhead: true,
  },
  shape: {
    type: 'rect', // 'rect' | 'circle' | 'triangle' | 'diamond' | 'star' | 'line' | 'arrow'
    stroke: '#1e293b',
    fill: 'transparent',
    thickness: 2,
    opacity: 100,
    borderStyle: 'solid', // 'solid' | 'dashed' | 'dotted'
    cornerRadius: 0,
  },
  eraser: {
    mode: 'element', // 'precision' | 'element'
  },
}

/* --------------------------- component ------------------------------- */

export default function WhiteboardComponent({ board }) {
  const canvasEl = useRef(null)
  const workspaceRef = useRef(null)
  const canvasRef = useRef(null)
  const historyRef = useRef(createCanvasHistory())
  const wsRef = useRef(null)
  const applyingRemote = useRef(false) // loop-prevention guard
  const drawingPath = useRef(null) // active freehand path while drawing
  const shapeStart = useRef(null) // start point for line/shape drag
  const activeShape = useRef(null) // active shape being dragged-out
  const isPanning = useRef(false)
  const panStart = useRef({ x: 0, y: 0, scrollX: 0, scrollY: 0 })
  const fileInputRef = useRef(null)

  const [tool, setTool] = useState('hand')
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  // use a ref mirror so Fabric callbacks (which are bound once) always read
  // the latest tool/settings without re-binding listeners.
  const toolRef = useRef(tool)
  const settingsRef = useRef(settings)
  useEffect(() => {
    toolRef.current = tool
  }, [tool])
  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  const [saving, setSaving] = useState(false)
  const [lastSavedAt, setLastSavedAt] = useState(null)
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' })
  const [connStatus, setConnStatus] = useState('disconnected')
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)

  /* ================================================================== *
   * 1. Initialise the Fabric canvas once on mount.
   * ================================================================== */
  useEffect(() => {
    if (!canvasEl.current) return

    const canvas = new fabric.Canvas(canvasEl.current, {
      backgroundColor: '#ffffff',
      selection: false, // we manage selection per-tool
      preserveObjectStacking: true,
      isDrawingMode: false,
    })
    canvasRef.current = canvas

    // Stamp every new object with a stable id so deltas can reference it.
    const stampId = (obj) => {
      if (!obj.id) obj.id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    }
    canvas.on('object:added', (e) => {
      const obj = e.target
      if (!obj) return
      stampId(obj)
      if (applyingRemote.current) return // remote render: don't re-broadcast
      broadcast('ADD', obj)
      pushHistoryDebounced()
    })
    canvas.on('object:modified', (e) => {
      const obj = e.target
      if (!obj || applyingRemote.current) return
      broadcast('MODIFY', obj)
      pushHistoryDebounced()
    })
    canvas.on('object:moving', (e) => {
      const obj = e.target
      if (!obj || applyingRemote.current) return
      // high-frequency: send lightweight MODIFY without history spam.
      broadcast('MOVING', obj, { skipHistory: true })
    })
    canvas.on('object:removed', (e) => {
      const obj = e.target
      if (!obj || applyingRemote.current) return
      broadcast('REMOVE', obj, { justId: true })
      pushHistoryDebounced()
    })

    // Size from the available workspace, not the canvas' inline wrapper. The
    // latter starts at the HTML canvas default (300x150), which made the
    // drawing surface appear tiny on first render.
    const resize = () => {
      const workspace = workspaceRef.current
      const width = Math.max((workspace?.clientWidth || 1000) - 32, 1000)
      const height = Math.max((workspace?.clientHeight || 700) - 32, 700)
      canvas.setDimensions({ width, height })
      canvas.renderAll()
    }
    resize()
    window.addEventListener('resize', resize)

    // Zoom the Fabric viewport around the pointer and consume the wheel event
    // so Ctrl/Cmd + wheel does not zoom the browser window while drawing.
    const onMouseWheel = (opt) => {
      const event = opt.e
      let zoom = canvas.getZoom()
      zoom *= Math.pow(0.999, event.deltaY)
      zoom = Math.min(4, Math.max(0.25, zoom))
      canvas.zoomToPoint(new fabric.Point(event.offsetX, event.offsetY), zoom)
      event.preventDefault()
      event.stopPropagation()
    }
    canvas.on('mouse:wheel', onMouseWheel)

    return () => {
      window.removeEventListener('resize', resize)
      canvas.off('mouse:wheel', onMouseWheel)
      if (wsRef.current) {
        wsRef.current.disconnect()
        wsRef.current = null
      }
      canvas.dispose()
      canvasRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ================================================================== *
   * 2. Load existing board state on mount / when board id changes.
   *    Uses the applyingRemote guard so loading does not broadcast.
   * ================================================================== */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !board) return

    const load = () => {
      const raw = board.canvasState
      applyingRemote.current = true
      try {
        if (raw && raw !== '{}' && raw !== 'null') {
          const json = typeof raw === 'string' ? JSON.parse(raw) : raw
          canvas.loadFromJSON(json, () => {
            canvas.getObjects().forEach((o) => {
              if (!o.id) o.id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
            })
            canvas.renderAll()
            applyingRemote.current = false
            historyRef.current.reset(canvas.toJSON())
            refreshUndoRedo()
          })
        } else {
          canvas.renderAll()
          applyingRemote.current = false
          historyRef.current.reset(canvas.toJSON())
          refreshUndoRedo()
        }
      } catch (err) {
        console.warn('Failed to load canvas state:', err)
        applyingRemote.current = false
        setStatusMsg({
          type: 'warn',
          text: 'Saved canvas state could not be loaded — starting fresh.',
        })
      }
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board])

  /* ================================================================== *
   * 3. WebSocket connection — STOMP subscribe to /topic/board/{id}.
   *    Established once the board is available; torn down on unmount.
   * ================================================================== */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !board) return

    const token = localStorage.getItem('token')
    const userRaw = localStorage.getItem('user')
    const username = userRaw ? JSON.parse(userRaw).username : 'anonymous'
    if (!token) return

    const socket = createBoardSocket({
      boardId: board.id,
      token,
      username,
      onDelta: (delta) => applyRemoteDelta(delta),
      onStatus: (s) => setConnStatus(s),
    })
    wsRef.current = socket

    return () => {
      socket.disconnect()
      wsRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board])

  /* ================================================================== *
   * 4. Broadcast helper — emit a delta over the WebSocket.
   * ================================================================== */
  const broadcast = useCallback(
    (action, obj, opts = {}) => {
      const ws = wsRef.current
      const canvas = canvasRef.current
      if (!ws || !canvas) return
      const id = obj.id || obj._id
      const payload = {
        action,
        objectId: id,
      }
      if (action === 'ADD' || action === 'MODIFY' || action === 'MOVING') {
        // Serialise a single Fabric object (not the whole canvas).
        payload.object = obj.toObject(['id'])
      }
      if (action === 'CLEAR') {
        payload.object = null
      }
      ws.send(payload)
      // history handled by caller flags
      void opts
    },
    []
  )

  /* ================================================================== *
   * 5. Apply an inbound remote delta — loop-prevention via guard.
   * ================================================================== */
  const applyRemoteDelta = useCallback((delta) => {
    const canvas = canvasRef.current
    if (!canvas) return
    // Drop our own echo (the server broadcasts to all subscribers incl. us).
    const me = (() => {
      try {
        return JSON.parse(localStorage.getItem('user') || '{}').username
      } catch {
        return null
      }
    })()
    if (delta.senderId && me && delta.senderId === me) return

    applyingRemote.current = true
    try {
      const action = (delta.action || '').toUpperCase()
      if (action === 'CLEAR') {
        canvas.clear()
        canvas.backgroundColor = '#ffffff'
        canvas.renderAll()
      } else if (action === 'REMOVE') {
        const existing = findById(canvas, delta.objectId)
        if (existing) canvas.remove(existing)
        canvas.renderAll()
      } else if (action === 'ADD') {
        // Avoid duplicates if the id already exists (e.g. race).
        if (delta.objectId && findById(canvas, delta.objectId)) return
        fabric.util.enlivenObjects([delta.object], (objs) => {
          objs.forEach((o) => {
            if (!o.id && delta.objectId) o.id = delta.objectId
            canvas.add(o)
          })
          canvas.renderAll()
        })
      } else if (action === 'MODIFY' || action === 'MOVING') {
        const existing = findById(canvas, delta.objectId)
        if (existing && delta.object) {
          existing.set(delta.object)
          existing.setCoords()
          canvas.renderAll()
        } else if (delta.object) {
          // object not present locally yet — add it (eventual consistency)
          fabric.util.enlivenObjects([delta.object], (objs) => {
            objs.forEach((o) => {
              if (!o.id && delta.objectId) o.id = delta.objectId
              canvas.add(o)
            })
            canvas.renderAll()
          })
        }
      }
    } catch (err) {
      console.warn('Failed to apply remote delta:', err)
    } finally {
      applyingRemote.current = false
    }
  }, [])

  /* ================================================================== *
   * 6. History (undo/redo) helpers.
   * ================================================================== */
  const historyTimer = useRef(null)
  const pushHistoryDebounced = useCallback(() => {
    if (historyTimer.current) clearTimeout(historyTimer.current)
    historyTimer.current = setTimeout(() => {
      const canvas = canvasRef.current
      if (!canvas) return
      historyRef.current.push(canvas.toJSON(['id']))
      refreshUndoRedo()
    }, 250)
  }, [])

  const refreshUndoRedo = () => {
    setCanUndo(historyRef.current.canUndo())
    setCanRedo(historyRef.current.canRedo())
  }

  const restoreSnapshot = (snap) => {
    const canvas = canvasRef.current
    if (!canvas || !snap) return
    applyingRemote.current = true
    canvas.loadFromJSON(snap, () => {
      canvas.renderAll()
      applyingRemote.current = false
    })
  }

  const handleUndo = useCallback(() => {
    const snap = historyRef.current.undo()
    if (snap) {
      restoreSnapshot(snap)
      refreshUndoRedo()
      // broadcast a full clear+replay is heavy; for sprint 3 we broadcast
      // a CLEAR so peers resync on the next save. Peers keep working locally.
      const ws = wsRef.current
      if (ws) ws.send({ action: 'CLEAR' })
    }
  }, [])

  const handleRedo = useCallback(() => {
    const snap = historyRef.current.redo()
    if (snap) {
      restoreSnapshot(snap)
      refreshUndoRedo()
      const ws = wsRef.current
      if (ws) ws.send({ action: 'CLEAR' })
    }
  }, [])

  /* ================================================================== *
   * 7. Tool switching — reconfigure the Fabric canvas per active tool.
   * ================================================================== */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const t = tool

    // Reset interaction state.
    canvas.isDrawingMode = false
    canvas.selection = t === 'hand'
    canvas.defaultCursor = t === 'hand' ? 'grab' : 'crosshair'
    canvas.hoverCursor = t === 'hand' ? 'grab' : 'default'
    // Allow selecting/moving existing objects only in hand mode.
    canvas.getObjects().forEach((o) => {
      o.selectable = t === 'hand'
      o.evented = t === 'hand'
    })
    canvas.discardActiveObject()
    canvas.renderAll()

    // Pen-like drawing modes use Fabric's free drawing brush for pen/highlighter.
    if (t === 'pen') {
      const pen = settingsRef.current.pen
      if (pen.mode === 'pen' || pen.mode === 'highlighter') {
        canvas.isDrawingMode = true
        const brush = new fabric.PencilBrush(canvas)
        brush.color = withAlpha(pen.stroke, pen.opacity / 100)
        brush.width = pen.thickness
        if (pen.dashed) brush.strokeDashArray = [pen.thickness * 3, pen.thickness * 2]
        if (pen.mode === 'highlighter') {
          // semi-transparent, round cap, blended
          brush.color = withAlpha(pen.stroke, 0.35)
          brush.width = Math.max(pen.thickness, 12)
        }
        canvas.freeDrawingBrush = brush
      }
      // 'line' / 'arrow' modes are handled by mouse:down/up below.
    }
    if (t === 'shape') {
      canvas.defaultCursor = 'crosshair'
    }
    if (t === 'eraser') {
      canvas.defaultCursor = 'crosshair'
    }
    if (t === 'text') {
      canvas.defaultCursor = 'text'
    }
    if (t === 'image') {
      // open the file picker immediately when the image tool is chosen
      if (fileInputRef.current) fileInputRef.current.click()
    }
  }, [tool, settings])

  /* ================================================================== *
   * 8. Mouse / touch handlers for line, arrow, shapes, erasers, text.
   * ================================================================== */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const pointerPos = () => {
      const p = canvas.getPointer()
      return { x: p.x, y: p.y }
    }

    /* ---- mouse down ---- */
    const onMouseDown = (opt) => {
      const t = toolRef.current
      const pen = settingsRef.current.pen
      const shape = settingsRef.current.shape
      const eraser = settingsRef.current.eraser

      if (t === 'hand') {
        // Pan via space-drag is handled by the canvas wrapper scroll; here we
        // allow default selection. Middle-mouse or left-drag on empty area pans.
        if (opt.e && (opt.e.button === 1 || (opt.e.button === 0 && !opt.target))) {
          isPanning.current = true
          const viewport = canvas.viewportTransform
          panStart.current = {
            x: opt.e.clientX,
            y: opt.e.clientY,
            scrollX: viewport ? viewport[4] : 0,
            scrollY: viewport ? viewport[5] : 0,
          }
        }
        return
      }

      if (t === 'eraser') {
        const target = opt.target
        if (eraser.mode === 'element' && target) {
          // Whole-element erase: remove on contact.
          canvas.remove(target)
          canvas.renderAll()
        } else if (eraser.mode === 'precision' && target) {
          // Precision: only erase the touched object (Fabric paths/strokes).
          // For freehand paths we split by removing the path segment — for
          // sprint 3 we remove the touched stroke object (a pragmatic
          // interpretation that still removes only the touched stroke).
          if (target.type === 'path') {
            canvas.remove(target)
          } else {
            canvas.remove(target)
          }
          canvas.renderAll()
        }
        return
      }

      if (t === 'text') {
        const pos = pointerPos()
        const text = new fabric.IText('Text', {
          left: pos.x,
          top: pos.y,
          fontFamily: 'Inter, sans-serif',
          fontSize: 24,
          fill: '#1e293b',
          editable: true,
        })
        stampNewId(text)
        canvas.add(text)
        canvas.setActiveObject(text)
        text.enterEditing()
        text.selectAll()
        canvas.renderAll()
        setTool('hand')
        return
      }

      if (t === 'pen' && (pen.mode === 'line' || pen.mode === 'arrow')) {
        const pos = pointerPos()
        shapeStart.current = pos
        const line = new fabric.Line([pos.x, pos.y, pos.x, pos.y], {
          stroke: withAlpha(pen.stroke, pen.opacity / 100),
          strokeWidth: pen.thickness,
          strokeDashArray: pen.dashed ? [pen.thickness * 3, pen.thickness * 2] : null,
          strokeLineCap: 'round',
        })
        stampNewId(line)
        activeShape.current = line
        canvas.add(line)
        return
      }

      if (t === 'shape') {
        const pos = pointerPos()
        shapeStart.current = pos
        const obj = makeShape(shape.type, pos, shape)
        if (obj) {
          stampNewId(obj)
          activeShape.current = obj
          canvas.add(obj)
        }
        return
      }
    }

    /* ---- mouse move (drag-out) ---- */
    const onMouseMove = (opt) => {
      const t = toolRef.current
      const pen = settingsRef.current.pen

      if (isPanning.current && t === 'hand') {
        const v = canvas.viewportTransform || [1, 0, 0, 1, 0, 0]
        v[4] = panStart.current.scrollX + (opt.e.clientX - panStart.current.x)
        v[5] = panStart.current.scrollY + (opt.e.clientY - panStart.current.y)
        canvas.setViewportTransform(v)
        return
      }

      const obj = activeShape.current
      if (!obj) return
      const pos = pointerPos()
      const start = shapeStart.current

      if (t === 'pen' && (pen.mode === 'line' || pen.mode === 'arrow')) {
        obj.set({ x2: pos.x, y2: pos.y })
        obj.setCoords()
        canvas.renderAll()
        return
      }
      if (t === 'shape') {
        resizeShape(obj, start, pos)
        obj.setCoords()
        canvas.renderAll()
        return
      }
    }

    /* ---- mouse up (commit drag-out) ---- */
    const onMouseUp = () => {
      isPanning.current = false
      const t = toolRef.current
      const pen = settingsRef.current.pen
      const obj = activeShape.current
      if (obj) {
        // Convert a line into an arrow if requested.
        if (t === 'pen' && pen.mode === 'arrow' && pen.arrowhead && obj.type === 'line') {
          attachArrowhead(obj)
        }
        canvas.renderAll()
        activeShape.current = null
        shapeStart.current = null
        // After placing a shape/line, stay on the tool so the user can draw
        // more; switch to hand only for text (handled above).
      }
    }

    canvas.on('mouse:down', onMouseDown)
    canvas.on('mouse:move', onMouseMove)
    canvas.on('mouse:up', onMouseUp)

    return () => {
      canvas.off('mouse:down', onMouseDown)
      canvas.off('mouse:move', onMouseMove)
      canvas.off('mouse:up', onMouseUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ================================================================== *
   * 9. Image upload (Image tool).
   * ================================================================== */
  const handleImageUpload = useCallback((e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // reset so the same file can be picked again
    if (!file) return
    const canvas = canvasRef.current
    if (!canvas) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      fabric.Image.fromURL(ev.target.result, (img) => {
        // Scale to a sensible max dimension.
        const max = 360
        const scale = Math.min(max / img.width, max / img.height, 1)
        img.scale(scale)
        img.set({ left: 120, top: 100 })
        stampNewId(img)
        canvas.add(img)
        canvas.setActiveObject(img)
        canvas.renderAll()
      })
    }
    reader.readAsDataURL(file)
    setTool('hand')
  }, [])

  /* ================================================================== *
   * 10. Save — serialise canvas + PUT to backend (REST persistence).
   * ================================================================== */
  const handleSave = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas || !board) return
    setSaving(true)
    setStatusMsg({ type: '', text: '' })
    try {
      const canvasState = JSON.stringify(canvas.toJSON(['id']))
      const updated = await boardApi.update(board.id, {
        title: board.title,
        canvasState,
      })
      setLastSavedAt(
        new Date(updated.updatedAt || Date.now()).toLocaleTimeString()
      )
      setStatusMsg({ type: 'success', text: 'Board saved successfully.' })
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

  /* ================================================================== *
   * 11. Keyboard shortcuts (undo/redo, delete).
   * ================================================================== */
  useEffect(() => {
    const onKey = (e) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const active = canvas.getActiveObject()
      if (active && active.isEditing) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) handleRedo()
        else handleUndo()
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        handleRedo()
        return
      }
      if (active && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault()
        canvas.remove(active)
        canvas.discardActiveObject()
        canvas.renderAll()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handleUndo, handleRedo])

  /* ================================================================== *
   * 12. Render.
   * ================================================================== */
  const statusStyles = {
    success: 'border-green-200 bg-green-50 text-green-700',
    error: 'border-red-200 bg-red-50 text-red-700',
    warn: 'border-amber-200 bg-amber-50 text-amber-700',
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-100">
      {/* Floating toolbar (fixed, above canvas) */}
      <FloatingToolbar
        tool={tool}
        onToolChange={setTool}
        settings={settings}
        onSettingsChange={setSettings}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={canUndo}
        canRedo={canRedo}
      />

      {/* hidden file input for the image tool */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageUpload}
      />

      {/* Canvas surface */}
      <div ref={workspaceRef} className="absolute inset-0 overflow-auto overscroll-contain">
        <div className="mx-auto mt-4 inline-block rounded-xl bg-white shadow-lg ring-1 ring-black/5">
          <canvas ref={canvasEl} />
        </div>
      </div>

      {/* Status + connection + save bar (top-right, floating) */}
      <div className="fixed right-4 top-20 z-40 flex items-center gap-3">
        <ConnectionPill status={connStatus} />
        {statusMsg.text && (
          <div
            className={`rounded-lg border px-3 py-1.5 text-xs shadow-sm ${
              statusStyles[statusMsg.type] || statusStyles.success
            }`}
          >
            {statusMsg.text}
          </div>
        )}
        {lastSavedAt && (
          <span className="hidden text-xs text-slate-400 sm:inline">
            Saved {lastSavedAt}
          </span>
        )}
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white shadow-md transition hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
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

      {/* subtle hint footer */}
      <div className="pointer-events-none fixed bottom-3 left-1/2 z-30 -translate-x-1/2 rounded-full bg-white/70 px-4 py-1.5 text-[11px] text-slate-500 shadow-sm backdrop-blur">
        {TOOL_HINTS[tool] || 'Pick a tool from the floating toolbar to start drawing.'}
      </div>
    </div>
  )
}

/* ===================== connection status pill ======================= */
function ConnectionPill({ status }) {
  const map = {
    connected: { dot: 'bg-green-500', text: 'Live', tone: 'text-green-700' },
    connecting: { dot: 'bg-amber-500 animate-pulse', text: 'Connecting…', tone: 'text-amber-700' },
    disconnected: { dot: 'bg-slate-400', text: 'Offline', tone: 'text-slate-500' },
    error: { dot: 'bg-red-500', text: 'Error', tone: 'text-red-700' },
  }
  const m = map[status] || map.disconnected
  return (
    <span
      className={`flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-medium shadow-sm backdrop-blur ${m.tone}`}
      title={`WebSocket: ${status}`}
    >
      <span className={`h-2 w-2 rounded-full ${m.dot}`} />
      {m.text}
    </span>
  )
}

/* ============================ helpers ================================ */

const TOOL_HINTS = {
  hand: 'Drag to pan • click an object to select & move • Del to remove',
  pen: 'Draw freely • long-press / caret for Pen, Highlighter, Line, Arrow',
  shape: 'Drag on the canvas to draw a shape • caret to pick a shape',
  text: 'Click on the canvas to drop text, then type',
  image: 'Upload an image — it is scaled and placed on the canvas',
  eraser: 'Click an element to erase • caret for Precision / Element mode',
}

/** Stamp a stable id onto a freshly created Fabric object. */
function stampNewId(obj) {
  if (!obj.id) {
    obj.id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  }
}

/** Find a Fabric object by our stamped id. */
function findById(canvas, id) {
  if (!id) return null
  return canvas.getObjects().find((o) => o.id === id)
}

/** Convert a hex colour + alpha (0..1) to an rgba() string. */
function withAlpha(hex, alpha) {
  if (!hex || hex === 'transparent') return `rgba(0,0,0,${alpha})`
  if (hex.startsWith('rgba') || hex.startsWith('rgb')) return hex
  const h = hex.replace('#', '')
  const full =
    h.length === 3
      ? h.split('').map((c) => c + c).join('')
      : h
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

/** Create a Fabric shape object given the shape type + start point + settings. */
function makeShape(type, pos, shape) {
  const common = {
    left: pos.x,
    top: pos.y,
    stroke: shape.stroke,
    fill: shape.fill === 'transparent' ? 'transparent' : withAlpha(shape.fill, shape.opacity / 100),
    strokeWidth: shape.thickness,
    opacity: shape.opacity / 100,
    strokeDashArray:
      shape.borderStyle === 'dashed'
        ? [shape.thickness * 3, shape.thickness * 2]
        : shape.borderStyle === 'dotted'
        ? [Math.max(1, shape.thickness), Math.max(2, shape.thickness * 2)]
        : null,
    strokeLineCap: shape.borderStyle === 'dotted' ? 'round' : 'butt',
  }
  switch (type) {
    case 'rect':
      return new fabric.Rect({ ...common, width: 1, height: 1, rx: shape.cornerRadius, ry: shape.cornerRadius })
    case 'circle':
      return new fabric.Circle({ ...common, radius: 1 })
    case 'triangle':
      return new fabric.Triangle({ ...common, width: 1, height: 1 })
    case 'diamond': {
      // base points in unit space; rescaled during drag via resizeShape().
      const diamondPts = [
        { x: 0.5, y: 0 },
        { x: 1, y: 0.5 },
        { x: 0.5, y: 1 },
        { x: 0, y: 0.5 },
      ]
      const poly = new fabric.Polygon(diamondPts, { ...common, width: 1, height: 1 })
      poly._basePoints = diamondPts
      poly._baseW = 1
      poly._baseH = 1
      return poly
    }
    case 'star': {
      const starPts = starPoints(5, 0.5, 0.2, 0.5, 0.5)
      const poly = new fabric.Polygon(starPts, { ...common })
      poly._basePoints = starPts
      poly._baseW = 1
      poly._baseH = 1
      return poly
    }
    case 'line':
      return new fabric.Line([pos.x, pos.y, pos.x, pos.y], {
        stroke: common.stroke,
        strokeWidth: common.strokeWidth,
        strokeDashArray: common.strokeDashArray,
        strokeLineCap: 'round',
        opacity: common.opacity,
      })
    case 'arrow':
      return new fabric.Line([pos.x, pos.y, pos.x, pos.y], {
        stroke: common.stroke,
        strokeWidth: common.strokeWidth,
        strokeDashArray: common.strokeDashArray,
        strokeLineCap: 'round',
        opacity: common.opacity,
      })
    default:
      return null
  }
}

/** Resize a dragged-out shape from start point to current pointer. */
function resizeShape(obj, start, pos) {
  const left = Math.min(start.x, pos.x)
  const top = Math.min(start.y, pos.y)
  const w = Math.max(1, Math.abs(pos.x - start.x))
  const h = Math.max(1, Math.abs(pos.y - start.y))
  if (obj.type === 'circle') {
    const r = Math.max(1, Math.max(w, h) / 2)
    obj.set({ radius: r, left: left - r + w / 2, top: top - r + h / 2 })
  } else if (obj.type === 'line' || obj.type === 'polyline') {
    obj.set({ x2: pos.x, y2: pos.y })
  } else if (obj.type === 'polygon') {
    // rebuild polygon points scaled to the bounding box
    if (obj._basePoints) {
      const pts = obj._basePoints.map((p) => ({
        x: left + (p.x / obj._baseW) * w,
        y: top + (p.y / obj._baseH) * h,
      }))
      obj.set({ points: pts, left, top, width: w, height: h })
      obj.setCoords()
    } else {
      obj.set({ left, top, width: w, height: h })
    }
  } else {
    obj.set({ left, top, width: w, height: h })
  }
}

/** Attach an arrowhead (triangle) to a line object. */
function attachArrowhead(line) {
  const x1 = line.x1
  const y1 = line.y1
  const x2 = line.x2
  const y2 = line.y2
  const dx = x2 - x1
  const dy = y2 - y1
  const angle = Math.atan2(dy, dx)
  const len = Math.max(10, line.strokeWidth * 3)
  const tipX = x2
  const tipY = y2
  const baseX = tipX - len * Math.cos(angle)
  const baseY = tipY - len * Math.sin(angle)
  const leftBaseX = baseX + (len / 2) * Math.sin(angle)
  const leftBaseY = baseY - (len / 2) * Math.cos(angle)
  const rightBaseX = baseX - (len / 2) * Math.sin(angle)
  const rightBaseY = baseY + (len / 2) * Math.cos(angle)
  const head = new fabric.Polygon(
    [
      { x: tipX, y: tipY },
      { x: leftBaseX, y: leftBaseY },
      { x: rightBaseX, y: rightBaseY },
    ],
    {
      fill: line.stroke,
      stroke: line.stroke,
      strokeWidth: 1,
      selectable: true,
    }
  )
  stampNewId(head)
  const canvas = line.canvas
  if (canvas) {
    canvas.add(head)
  }
}

/** Compute the 2N points of a star polygon (for the Star shape). */
function starPoints(spikes, outer, inner, cx, cy) {
  const pts = []
  let rot = -Math.PI / 2
  const step = Math.PI / spikes
  for (let i = 0; i < spikes; i++) {
    pts.push({ x: cx + outer * Math.cos(rot), y: cy + outer * Math.sin(rot) })
    rot += step
    pts.push({ x: cx + inner * Math.cos(rot), y: cy + inner * Math.sin(rot) })
    rot += step
  }
  return pts
}
