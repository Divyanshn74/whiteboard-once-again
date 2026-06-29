/**
 * Monochrome SVG icon set for the floating whiteboard toolbar.
 *
 * All icons share a consistent 24x24 viewBox, currentColor stroke, and
 * 1.8 stroke-width so the toolbar reads as a single clean monochrome family.
 * No external dependency — each icon is a tiny stateless function component
 * that forwards props (className, style, etc.) to the <svg>.
 *
 * Usage:
 *   <HandIcon className="h-5 w-5" />
 */

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
}

const Icon = ({ children, ...props }) => (
  <svg {...base} {...props}>
    {children}
  </svg>
)

/* ---------- primary tools ---------- */

export const HandIcon = (props) => (
  <Icon {...props}>
    {/* Pan hand */}
    <path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11" />
    <path d="M12 11V4.5a1.5 1.5 0 0 1 3 0V11" />
    <path d="M15 11V6a1.5 1.5 0 0 1 3 0v6.5" />
    <path d="M9 11V8.5a1.5 1.5 0 0 0-3 0V14c0 3.5 2.5 6 6 6s6-2 6-5.5V13" />
  </Icon>
)

export const PenIcon = (props) => (
  <Icon {...props}>
    <path d="M12 19l7-7 3 3-7 7-3-3z" />
    <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
    <path d="M2 2l7.586 7.586" />
    <circle cx="11" cy="11" r="2" />
  </Icon>
)

export const ShapeIcon = (props) => (
  <Icon {...props}>
    <rect x="3.5" y="3.5" width="11" height="11" rx="1" />
    <circle cx="16.5" cy="16.5" r="4.5" />
  </Icon>
)

export const TextIcon = (props) => (
  <Icon {...props}>
    <path d="M4 6V4h16v2" />
    <path d="M9 20h6" />
    <path d="M12 4v16" />
  </Icon>
)

export const ImageIcon = (props) => (
  <Icon {...props}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <path d="M21 15l-5-5L5 21" />
  </Icon>
)

export const EraserIcon = (props) => (
  <Icon {...props}>
    <path d="M4 16l6 6h10" />
    <path d="M20 8l-8-6-9 9 6 6 11-9z" />
    <path d="M9 20l-5-5" />
  </Icon>
)

export const UndoIcon = (props) => (
  <Icon {...props}>
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h11a5 5 0 0 1 5 5v0a5 5 0 0 1-5 5H9" />
  </Icon>
)

export const RedoIcon = (props) => (
  <Icon {...props}>
    <path d="M15 14l5-5-5-5" />
    <path d="M20 9H9a5 5 0 0 0-5 5v0a5 5 0 0 0 5 5h6" />
  </Icon>
)

/* ---------- pen sub-menu ---------- */

export const PenSolidIcon = (props) => (
  <Icon {...props}>
    <path d="M12 19l7-7 3 3-7 7-3-3z" />
    <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
    <path d="M2 2l7.586 7.586" />
    <circle cx="11" cy="11" r="2" />
  </Icon>
)

export const HighlighterIcon = (props) => (
  <Icon {...props}>
    <path d="M9 14l-4 4v3h3l4-4" />
    <path d="M14 9l5 5-4 4-5-5z" />
    <path d="M14 9l4-4a2 2 0 0 1 3 3l-4 4" />
  </Icon>
)

export const LineIcon = (props) => (
  <Icon {...props}>
    <line x1="5" y1="19" x2="19" y2="5" />
  </Icon>
)

export const ArrowIcon = (props) => (
  <Icon {...props}>
    <line x1="5" y1="19" x2="17" y2="7" />
    <path d="M9 7h8v8" />
  </Icon>
)

/* ---------- shape sub-menu ---------- */

export const RectIcon = (props) => (
  <Icon {...props}>
    <rect x="4" y="5" width="16" height="14" rx="1" />
  </Icon>
)

export const CircleIcon = (props) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8" />
  </Icon>
)

export const TriangleIcon = (props) => (
  <Icon {...props}>
    <path d="M12 4l9 16H3l9-16z" />
  </Icon>
)

export const DiamondIcon = (props) => (
  <Icon {...props}>
    <path d="M12 3l9 9-9 9-9-9 9-9z" />
  </Icon>
)

export const StarIcon = (props) => (
  <Icon {...props}>
    <path d="M12 3l2.6 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.3 2.9 1-6.1L3.3 9.5l6.1-.9L12 3z" />
  </Icon>
)

/* ---------- eraser sub-menu ---------- */

export const PrecisionEraserIcon = (props) => (
  <Icon {...props}>
    {/* thin targeted eraser */}
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
  </Icon>
)

export const ElementEraserIcon = (props) => (
  <Icon {...props}>
    {/* chunky whole-element eraser */}
    <path d="M4 16l6 6h10" />
    <path d="M20 8l-8-6-9 9 6 6 11-9z" />
    <path d="M9 20l-5-5" />
  </Icon>
)

/* ---------- contextual controls / chrome ---------- */

export const ChevronDownIcon = (props) => (
  <Icon {...props}>
    <path d="M6 9l6 6 6-6" />
  </Icon>
)

export const CloseIcon = (props) => (
  <Icon {...props}>
    <line x1="6" y1="6" x2="18" y2="18" />
    <line x1="18" y1="6" x2="6" y2="18" />
  </Icon>
)

export const SaveIcon = (props) => (
  <Icon {...props}>
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <path d="M17 21v-8H7v8M7 3v5h8" />
  </Icon>
)

export const SpinnerIcon = (props) => (
  <Icon {...props}>
    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
  </Icon>
)

export default {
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
  CloseIcon,
  SaveIcon,
  SpinnerIcon,
}
