import { useEffect, useRef } from 'react'

/**
 * Popover — a small floating panel anchored to the toolbar.
 *
 * Used by the Figma-style FloatingToolbar to host sub-menus and contextual
 * controls (stroke colour, thickness, opacity, etc.) without resorting to
 * large side panels. The popover:
 *   - renders in a portal-like fixed layer above the canvas,
 *   - closes when the user clicks outside or presses Escape,
 *   - is positioned to the right of the toolbar with a small gap.
 *
 * It is intentionally lightweight (no dependency on a headless-ui lib) and
 * controlled entirely by the parent via `open` / `onClose`.
 */
export default function Popover({
  open,
  onClose,
  children,
  className = '',
  ariaLabel,
}) {
  const ref = useRef(null)

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return
    const handlePointer = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        // Don't close if the click landed on the toolbar trigger itself —
        // the toolbar manages its own toggle state for that element.
        const trigger = e.target.closest('[data-toolbar-trigger]')
        if (trigger) return
        onClose?.()
      }
    }
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('touchstart', handlePointer, { passive: true })
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('touchstart', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={ariaLabel}
      className={`fixed z-50 rounded-2xl border border-white/60 bg-white/85 p-3 shadow-2xl shadow-slate-900/20 ring-1 ring-black/5 backdrop-blur-xl transition-opacity duration-150 dark:border-white/10 dark:bg-slate-900/85 ${className}`}
      style={{
        // Anchored to the right of the floating toolbar (which sits at
        // left-4). The exact vertical offset is provided per-popover via
        // inline style by the parent through className.
      }}
    >
      {children}
    </div>
  )
}
