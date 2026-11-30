/** Walking-scale distance: "40 m", "350 m", "1.2 km" (metres rounded to 5, never below 5). */
export function formatDistance(m: number): string {
  if (!Number.isFinite(m) || m < 0) return '';
  if (m < 1000) return `${Math.max(5, Math.round(m / 5) * 5)} m`;
  return `${(m / 1000).toFixed(1)} km`;
}
