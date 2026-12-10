/**
 * Design tokens for JavaScript consumers (Recharts, canvas, inline SVG).
 * MUST stay in sync with the @theme block in globals.css. OWNED BY DEVELOPER 1.
 * In JSX, prefer Tailwind classes (bg-surface, text-muted, ...) over these values.
 */
export const colors = {
  canvas: '#0B0D0C',
  sidebar: '#101311',
  surface: '#151A17',
  elevated: '#1B211D',
  accent: '#B7F34A',
  fg: '#F5F7F4',
  muted: '#929A93',
  subtle: '#646B65',
  line: '#282F29',
  success: '#72D69A',
  warning: '#E9B65A',
  danger: '#ED7373',
  info: '#7FB2E5',
}

/**
 * Ordered categorical series palette for charts. Accent first, then calm, distinguishable hues.
 * Use in order; do not pick random colours.
 */
export const seriesColors = ['#B7F34A', '#7FB2E5', '#E9B65A', '#72D69A', '#C49BE8', '#ED7373']
