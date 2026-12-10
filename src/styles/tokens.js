/**
 * Design tokens for JavaScript consumers (Recharts, canvas, inline SVG).
 * MUST stay in sync with the @theme block in globals.css. OWNED BY DEVELOPER 1.
 * In JSX, prefer Tailwind classes (bg-surface, text-muted, ...) over these values.
 */
export const colors = {
  canvas: '#000000',
  sidebar: '#080506',
  surface: '#0E0A0C',
  elevated: '#171114',
  brand: '#6D001A', // fills only (white text on it)
  accent: '#E56B93', // text, icons and chart lines
  fg: '#FFFFFF',
  muted: '#A8A0A3',
  subtle: '#8A8084',
  line: '#2A2024',
  success: '#72D69A',
  warning: '#E9B65A',
  danger: '#ED7373',
  info: '#7FB2E5',
}

/**
 * Ordered categorical series palette for charts. Accent first, then calm, distinguishable hues.
 * Use in order; do not pick random colours.
 */
export const seriesColors = ['#E56B93', '#7FB2E5', '#E9B65A', '#72D69A', '#C49BE8', '#B9AEB2']
