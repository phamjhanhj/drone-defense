/** Drone SVG icon (pointed nose faces North; billboard rotates with heading). Cached by colour. */
const cache = new Map<string, string>();

export function droneIconUrl(hex: string, lost = false): string {
  const key = hex + (lost ? ':x' : '');
  let u = cache.get(key);
  if (u) return u;
  const dash = lost ? 'stroke-dasharray="3 2"' : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
  <circle cx="24" cy="24" r="21" fill="none" stroke="${hex}" stroke-opacity=".45" stroke-width="1.5" ${dash}/>
  <path d="M24 5 L35 36 L24 30 L13 36 Z" fill="${hex}" fill-opacity=".9" stroke="#02060a" stroke-width="1.5" stroke-linejoin="round"/>
  <circle cx="24" cy="24" r="2.5" fill="#02060a"/>
</svg>`;
  u = 'data:image/svg+xml;base64,' + btoa(svg);
  cache.set(key, u);
  return u;
}
