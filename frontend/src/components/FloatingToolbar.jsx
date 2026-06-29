import { useEffect, useRef, useState } from 'react'
import Popover from './Popover'
import {
  ColorControl,
  SliderControl,
  SegmentedControl,
  ToggleControl,
  ControlDivider,
} from './controls'
import {
  HandIcon,
  PenIcon,
  ShapeIcon,
  TextIcon,
  ImageIcon,
  EraserIcon,
  UndoIcon,
  RedoIcon,
  PenSolidIcon,
  HighlighterIcon,
  LineIcon,
  ArrowIcon,
  RectIcon,
  CircleIcon,
  TriangleIcon,
  DiamondIcon,
  StarIcon,
  PrecisionEraserIcon,
  ElementEraserIcon,
  ChevronDownIcon,
} from './icons'

/**
 * FloatingToolbar — Figma-style left-side floating toolbar (Sprint 3 UI overhaul).
 *
 * Design goals (from the spec):
 *   - Fixed, floating, pill-shaped, rounded corners, soft shadows,
 *     glassmorphism (frosted-glass) styling.
 *   - Stays visible while zooming/panning; compact & touch-friendly on mobile.
 *   - Clean monochrome icons.
 *   - Active tool has a subtle highlighted background + left indicator bar.
 *   - Pen / Shape / Eraser have sub-menu popovers; clicking the parent tool
 *     activates the *last selected* sub-option (remembered).
 *   - Contextual controls (stroke colour, thickness, opacity, dashed toggle,
 *     arrowhead, fill, border style, corner radius) live in floating popovers
 *     — no huge side panels.
 *
 * The toolbar is a controlled component: it reads `tool` / `toolSettings` and
 * reports changes via `onToolChange` / `onSettingsChange`. The parent
 * (WhiteboardComponent) owns the Fabric canvas and applies the settings.
 *
 * Long-press on mobile opens the sub-menu popover; click on desktop both
 * activates the remembered option and (on the caret) opens the popover.
 */

const MAIN_TOOLS = ['hand', 'pen', 'shape', 'text', 'image', 'eraser']

export default function FloatingToolbar({
  tool,
  onToolChange,
  settings,
  onSettingsChange,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}) {
  // Which popover is currently open: null | 'pen' | 'shape' | 'eraser'
  const [openPopover, setOpenPopover] = useState(null)
  const [longPressTimer, setLongPressTimer] = useState(null)
  const popoverAnchorRef = useRef(null)

  // Remembered sub-options so clicking the parent tool reactivates the last
  // choice. They live in `settings` so the canvas engine can read them too.
  //   pen.mode      -> 'pen' | 'highlighter' | 'line' | 'arrow'
  //   shape.type    -> 'rect' | 'circle' | 'triangle' | 'diamond' | 'star' | 'line' | 'arrow'
  //   eraser.mode   -> 'precision' | 'element'

  const closePopover = () => setOpenPopover(null)

  /* ---------- main tool click ---------- */
  const handleMainClick = (id) => {
    if (id === 'undo') return onUndo?.()
    if (id === 'redo') return onRedo?.()
    if (id === 'text') {
      onToolChange('text')
      closePopover()
      return
    }
    if (id === 'image') {
      onToolChange('image')
      closePopover()
      return
    }
    if (id === 'hand') {
      onToolChange('hand')
      closePopover()
      return
    }
    // Tools with a sub-menu: clicking the body activates the remembered
    // option; the caret toggles the popover.
    onToolChange(id)
  }

  /* ---------- long-press (mobile) opens popover ---------- */
  const startLongPress = (id) => {
    if (!['pen', 'shape', 'eraser'].includes(id)) return
    const timer = setTimeout(() => setOpenPopover(id), 450)
    setLongPressTimer(timer)
  }
  const cancelLongPress = () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer)
      setLongPressTimer(null)
    }
  }

  /* ---------- pen sub-menu ---------- */
  const PEN_OPTIONS = [
    { id: 'pen', label: 'Pen', icon: PenSolidIcon },
    { id: 'highlighter', label: 'Highlighter', icon: HighlighterIcon },
    { id: 'line', label: 'Line', icon: LineIcon },
    { id: 'arrow', label: 'Arrow', icon: ArrowIcon },
  ]
  const selectPenOption = (mode) => {
    onSettingsChange({ ...settings, pen: { ...settings.pen, mode } })
    onToolChange('pen')
    setOpenPopover(null)
  }

  /* ---------- shape sub-menu ---------- */
  const SHAPE_OPTIONS = [
    { id: 'rect', label: 'Rectangle', icon: RectIcon },
    { id: 'circle', label: 'Circle', icon: CircleIcon },
    { id: 'triangle', label: 'Triangle', icon: TriangleIcon },
    { id: 'diamond', label: 'Diamond', icon: DiamondIcon },
    { id: 'star', label: 'Star', icon: StarIcon },
    { id: 'line', label: 'Line', icon: LineIcon },
    { id: 'arrow', label: 'Arrow', icon: ArrowIcon },
  ]
  const selectShapeOption = (type) => {
    onSettingsChange({ ...settings, shape: { ...settings.shape, type } })
    onToolChange('shape')
    setOpenPopover(null)
  }

  /* ---------- eraser sub-menu ---------- */
  const ERASER_OPTIONS = [
    { id: 'precision', label: 'Precision Eraser', icon: PrecisionEraserIcon, hint: 'Erase touched stroke portions' },
    { id: 'element', label: 'Element Eraser', icon: ElementEraserIcon, hint: 'Delete whole elements on contact' },
  ]
  const selectEraserOption = (mode) => {
    onSettingsChange({ ...settings, eraser: { ...settings.eraser, mode } })
    onToolChange('eraser')
    setOpenPopover(null)
  }

  return (
    <>
      {/* ---- Floating toolbar (fixed, left-centred, pill, glass) ---- */}
      <div
        ref={popoverAnchorRef}
        className="fixed left-4 top-1/2 z-40 -translate-y-1/2 flex-col gap-1 rounded-full border border-white/50 bg-white/70 p-1.5 shadow-2xl shadow-slate-900/20 ring-1 ring-black/5 backdrop-blur-xl sm:flex"
        style={{ display: 'flex' }}
        role="toolbar"
        aria-label="Whiteboard tools"
      >
        {MAIN_TOOLS.map((id) => {
          const meta = MAIN_TOOL_META[id]
          const Icon = meta.icon
          const active = tool === id
          const hasSubMenu = ['pen', 'shape', 'eraser'].includes(id)
          const popoverOpen = openPopover === id
          return (
            <div key={id} className="relative">
              <ToolButton
                active={active}
                label={meta.label}
                hasSubMenu={hasSubMenu}
                onClick={() => handleMainClick(id)}
                onCaretClick={() =>
                  hasSubMenu && setOpenPopover(popoverOpen ? null : id)
                }
                onTouchStart={() => startLongPress(id)}
                onTouchEnd={cancelLongPress}
                onTouchMove={cancelLongPress}
              >
                <Icon className="h-5 w-5" />
              </ToolButton>
            </div>
          )
        })}

        <Divider />

        <ToolButton
          label="Undo"
          disabled={!canUndo}
          onClick={() => onUndo?.()}
        >
          <UndoIcon className="h-5 w-5" />
        </ToolButton>
        <ToolButton
          label="Redo"
          disabled={!canRedo}
          onClick={() => onRedo?.()}
        >
          <RedoIcon className="h-5 w-5" />
        </ToolButton>
      </div>

      {/* ---- Popovers ---- */}
      <PenPopover
        open={openPopover === 'pen'}
        onClose={closePopover}
        anchorRef={popoverAnchorRef}
        options={PEN_OPTIONS}
        currentMode={settings.pen.mode}
        onSelect={selectPenOption}
        settings={settings}
        onSettingsChange={onSettingsChange}
      />
      <ShapePopover
        open={openPopover === 'shape'}
        onClose={closePopover}
        anchorRef={popoverAnchorRef}
        options={SHAPE_OPTIONS}
        currentType={settings.shape.type}
        onSelect={selectShapeOption}
        settings={settings}
        onSettingsChange={onSettingsChange}
      />
      <EraserPopover
        open={openPopover === 'eraser'}
        onClose={closePopover}
        anchorRef={popoverAnchorRef}
        options={ERASER_OPTIONS}
        currentMode={settings.eraser.mode}
        onSelect={selectEraserOption}
      />
    </>
  )
}

/* ===================================================================== *
 *  Tool button (pill cell with active highlight + left indicator)
 * ===================================================================== */
function ToolButton({
  active,
  label,
  hasSubMenu = false,
  disabled = false,
  onClick,
  onCaretClick,
  children,
  ...touch
}) {
  return (
    <div
      data-toolbar-trigger={hasSubMenu ? '1' : undefined}
      className={`group relative flex h-11 w-11 items-center justify-center rounded-full transition ${
        active
          ? 'bg-brand-500/15 text-brand-700'
          : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
      } ${disabled ? 'pointer-events-none opacity-40' : ''}`}
    >
      {/* active left indicator bar */}
      {active && (
        <span className="absolute -left-0.5 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-brand-500" />
      )}
      <button
        type="button"
        title={label}
        aria-label={label}
        aria-pressed={active}
        disabled={disabled}
        onClick={onClick}
        className="flex h-full w-full items-center justify-center"
        {...touch}
      >
        {children}
      </button>
      {hasSubMenu && (
        <button
          type="button"
          aria-label={`${label} options`}
          title={`${label} options`}
          onClick={onCaretClick}
          className="absolute bottom-0.5 right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-slate-200/80 text-slate-500 hover:bg-brand-500 hover:text-white"
          {...touch}
        >
          <ChevronDownIcon className="h-2.5 w-2.5" />
        </button>
      )}
    </div>
  )
}

function Divider() {
  return <div className="my-0.5 h-px w-7 self-center bg-slate-300/60" />
}

/* ===================================================================== *
 *  Pen popover — sub-menu + contextual controls
 * ===================================================================== */
function PenPopover({
  open,
  onClose,
  anchorRef,
  options,
  currentMode,
  onSelect,
  settings,
  onSettingsChange,
}) {
  const pen = settings.pen
  const set = (patch) => onSettingsChange({ ...settings, pen: { ...pen, ...patch } })

  // Position the popover to the right of the toolbar.
  const style = useAnchorStyle(anchorRef, open)

  return (
    <Popover open={open} onClose={onClose} ariaLabel="Pen options" className="w-60 space-y-3" >
      <div style={style} className="space-y-3">
        {/* sub-menu */}
        <div className="grid grid-cols-4 gap-1.5">
          {options.map((opt) => {
            const Icon = opt.icon
            const active = currentMode === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                title={opt.label}
                onClick={() => onSelect(opt.id)}
                className={`flex flex-col items-center gap-1 rounded-xl py-2 transition ${
                  active
                    ? 'bg-brand-500/15 text-brand-700 ring-1 ring-brand-500/30'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[9px] font-medium">{opt.label}</span>
              </button>
            )
          })}
        </div>

        <ControlDivider />

        <ColorControl
          label="Stroke"
          value={pen.stroke}
          onChange={(v) => set({ stroke: v })}
        />
        <SliderControl
          label="Thickness"
          value={pen.thickness}
          min={1}
          max={40}
          onChange={(v) => set({ thickness: v })}
          unit="px"
        />
        <SliderControl
          label="Opacity"
          value={pen.opacity}
          min={10}
          max={100}
          onChange={(v) => set({ opacity: v })}
          unit="%"
        />
        <ToggleControl
          label="Dashed"
          checked={pen.dashed}
          onChange={(v) => set({ dashed: v })}
        />
        {(pen.mode === 'arrow' || pen.mode === 'line') && (
          <ToggleControl
            label="Arrowhead"
            checked={pen.arrowhead}
            onChange={(v) => set({ arrowhead: v })}
          />
        )}
      </div>
    </Popover>
  )
}

/* ===================================================================== *
 *  Shape popover — sub-menu + contextual controls
 * ===================================================================== */
function ShapePopover({
  open,
  onClose,
  anchorRef,
  options,
  currentType,
  onSelect,
  settings,
  onSettingsChange,
}) {
  const shape = settings.shape
  const set = (patch) =>
    onSettingsChange({ ...settings, shape: { ...shape, ...patch } })

  const style = useAnchorStyle(anchorRef, open)

  return (
    <Popover open={open} onClose={onClose} ariaLabel="Shape options" className="w-60 space-y-3">
      <div style={style} className="space-y-3">
        <div className="grid grid-cols-4 gap-1.5">
          {options.map((opt) => {
            const Icon = opt.icon
            const active = currentType === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                title={opt.label}
                onClick={() => onSelect(opt.id)}
                className={`flex flex-col items-center gap-1 rounded-xl py-2 transition ${
                  active
                    ? 'bg-brand-500/15 text-brand-700 ring-1 ring-brand-500/30'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[9px] font-medium">{opt.label}</span>
              </button>
            )
          })}
        </div>

        <ControlDivider />

        <ColorControl
          label="Outline"
          value={shape.stroke}
          onChange={(v) => set({ stroke: v })}
        />
        <ColorControl
          label="Fill"
          value={shape.fill}
          onChange={(v) => set({ fill: v })}
          allowTransparent
        />
        <SliderControl
          label="Stroke"
          value={shape.thickness}
          min={1}
          max={20}
          onChange={(v) => set({ thickness: v })}
          unit="px"
        />
        <SliderControl
          label="Opacity"
          value={shape.opacity}
          min={10}
          max={100}
          onChange={(v) => set({ opacity: v })}
          unit="%"
        />
        <SegmentedControl
          label="Border style"
          options={[
            { value: 'solid', label: 'Solid' },
            { value: 'dashed', label: 'Dashed' },
            { value: 'dotted', label: 'Dotted' },
          ]}
          value={shape.borderStyle}
          onChange={(v) => set({ borderStyle: v })}
        />
        {currentType === 'rect' && (
          <SliderControl
            label="Corner radius"
            value={shape.cornerRadius}
            min={0}
            max={60}
            onChange={(v) => set({ cornerRadius: v })}
            unit="px"
          />
        )}
      </div>
    </Popover>
  )
}

/* ===================================================================== *
 *  Eraser popover — two modes
 * ===================================================================== */
function EraserPopover({ open, onClose, anchorRef, options, currentMode, onSelect }) {
  const style = useAnchorStyle(anchorRef, open)
  return (
    <Popover open={open} onClose={onClose} ariaLabel="Eraser modes" className="w-56">
      <div style={style} className="space-y-1.5">
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Eraser mode
        </div>
        {options.map((opt) => {
          const Icon = opt.icon
          const active = currentMode === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
                active
                  ? 'bg-brand-500/15 text-brand-700 ring-1 ring-brand-500/30'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="flex flex-col">
                <span className="text-xs font-medium">{opt.label}</span>
                <span className="text-[10px] text-slate-400">{opt.hint}</span>
              </span>
            </button>
          )
        })}
      </div>
    </Popover>
  )
}

/* ===================================================================== *
 *  Anchor positioning hook — place popover to the right of the toolbar
 * ===================================================================== */
function useAnchorStyle(anchorRef, open) {
  const [style, setStyle] = useState({ left: 0, top: 0 })
  useEffect(() => {
    if (!open || !anchorRef.current) return
    const rect = anchorRef.current.getBoundingClientRect()
    setStyle({ left: rect.right + 12, top: rect.top })
  }, [open, anchorRef])
  return {
    position: 'fixed',
    left: style.left,
    top: style.top,
  }
}

/* ===================================================================== *
 *  Static metadata for the main tools
 * ===================================================================== */
const MAIN_TOOL_META = {
  hand: { label: 'Hand / Pan', icon: HandIcon },
  pen: { label: 'Pen', icon: PenIcon },
  shape: { label: 'Shape', icon: ShapeIcon },
  text: { label: 'Text', icon: TextIcon },
  image: { label: 'Image', icon: ImageIcon },
  eraser: { label: 'Eraser', icon: EraserIcon },
}
