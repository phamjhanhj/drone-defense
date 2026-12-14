import { onGround, type Drone } from '../data/types';

export interface Conflict { a: string; b: string; kind: 'now' | 'predicted'; distanceM: number; verticalM: number; tCPA: number }
const moving = (d: Drone) => !onGround(d) && d.status !== 'lost';
export function conflicts(drones: Drone[], horizonS = 30, limitM = 300, verticalLimitM = 60): Conflict[] {
  const out: Conflict[] = [];
  for (let i = 0; i < drones.length; i++) for (let j = i + 1; j < drones.length; j++) {
    const a = drones[i], b = drones[j]; if (!moving(a) || !moving(b)) continue;
    const lat = (a.lat + b.lat) * Math.PI / 360;
    const rx = (b.lon - a.lon) * 111_000 * Math.cos(lat), ry = (b.lat - a.lat) * 111_000;
    const velocity = (d: Drone) => { const h = d.headingDeg * Math.PI / 180; return { x: Math.sin(h) * d.speedMs, y: Math.cos(h) * d.speedMs }; };
    const va = velocity(a), vb = velocity(b), vx = vb.x - va.x, vy = vb.y - va.y;
    const vv = vx * vx + vy * vy;
    const tCPA = vv < 1e-6 ? 0 : Math.max(0, Math.min(horizonS, -(rx * vx + ry * vy) / vv));
    const dx = rx + vx * tCPA, dy = ry + vy * tCPA;
    const horizontal = Math.hypot(dx, dy), vertical = Math.abs(a.altM - b.altM);
    const nowH = Math.hypot(rx, ry);
    if (nowH < limitM && vertical < verticalLimitM) out.push({ a: a.id, b: b.id, kind: 'now', distanceM: nowH, verticalM: vertical, tCPA: 0 });
    else if (horizontal < limitM && vertical < verticalLimitM) out.push({ a: a.id, b: b.id, kind: 'predicted', distanceM: horizontal, verticalM: vertical, tCPA });
  }
  return out;
}
