/**
 * Contextual control widgets used inside the floating toolbar popovers.
 *
 * Each is a tiny, self-contained, controlled component styled to match the
 * Figma-style glassmorphism popover aesthetic. They are intentionally
 * framework-light (plain inputs + Tailwind) so they compose freely.
 */

const SWATCH_PRESETS = [
  '#1e293b', '#ef4444', '#f97316', '#eab308',
  '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6',
  '#ec4899', '#ffffff', '#94a3b8', 'transparent',
]

/**
 * Colour swatch grid + native picker. `allowTransparent` shows a "none"
 * swatch (used for shape fill).
 */
export function ColorControl({ label, value, onChange, allowTransparent = false }) {
  const isTransparent = value === 'transparent' || !value
  return (
    <div className="space-y-1.5">
      {label && (
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            {label}
          </span>
          <span className="text-[10px] font-medium text-slate-400">
            {isTransparent ? 'None' : value}
          </span>
        </div>
      )}
      <div className="grid grid-cols-6 gap-1.5">
        {SWATCH_PRESETS.filter((c) => (allowTransparent ? true : c !== 'transparent')).map((c) => {
          const transparent = c === 'transparent'
          const active = transparent ? isTransparent : value?.toLowerCase() === c.toLowerCase()
          return (
            <button
              key={c}
              type="button"
              title={transparent ? 'No fill' : c}
              onClick={() => onChange(transparent ? 'transparent' : c)}
              className={`h-6 w-6 rounded-md border transition ${
                active
                  ? 'border-brand-500 ring-2 ring-brand-500/30'
                  : 'border-slate-200 hover:border-slate-400'
              }`}
              style={
                transparent
                  ? {
                      backgroundImage:
                        'linear-gradient(45deg,#cbd5e1 25%,transparent 25%,transparent 75%,#cbd5e1 75%),linear-gradient(45deg,#cbd5e1 25%,transparent 25%,transparent 75%,#cbd5e1 75%)',
                      backgroundSize: '8px 8px',
                      backgroundPosition: '0 0,4px 4px',
                    }
                  : { backgroundColor: c }
              }
            />
          )
        })}
      </div>
      {/* native picker for custom colours */}
      <div className="flex items-center gap-2 pt-0.5">
        <input
          type="color"
          value={isTransparent ? '#ffffff' : value}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 w-8 cursor-pointer rounded border border-slate-200 bg-white p-0"
          aria-label="Custom color"
        />
        <span className="text-[10px] text-slate-400">Custom</span>
      </div>
    </div>
  )
}

/**
 * Range slider with label + live value.
 */
export function SliderControl({ label, value, min = 1, max = 50, step = 1, onChange, unit = '' }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          {label}
        </span>
        <span className="text-[10px] font-medium text-slate-500">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-brand-500"
      />
    </div>
  )
}

/**
 * Segmented toggle group (e.g. border style: solid / dashed / dotted).
 */
export function SegmentedControl({ label, options, value, onChange }) {
  return (
    <div className="space-y-1">
      {label && (
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          {label}
        </span>
      )}
      <div className="flex rounded-lg bg-slate-100 p-0.5">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
              value === opt.value
                ? 'bg-white text-slate-800 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Boolean toggle (e.g. dashed on/off, arrowhead on/off).
 */
export function ToggleControl({ label, checked, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between rounded-lg bg-slate-100 px-2.5 py-1.5"
    >
      <span className="text-[11px] font-medium text-slate-600">{label}</span>
      <span
        className={`relative h-4 w-7 rounded-full transition ${
          checked ? 'bg-brand-500' : 'bg-slate-300'
        }`}
      >
        <span
          className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${
            checked ? 'left-3.5' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  )
}

/**
 * Thin section divider used between control groups inside a popover.
 */
export function ControlDivider() {
  return <div className="my-1 h-px w-full bg-slate-200/70" />
}
