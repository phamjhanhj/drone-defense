import { bus } from '../core';
import type { Drone } from '../data/types';
import { alertsOf } from './store';
import type { Conflict } from './conflict';

export interface AlertEvent { seq: number; t: number; level: 'info' | 'warn' | 'crit'; source: string; droneId?: string; text: string; acked: boolean; active?: boolean }
export class AlertCenter {
  private seq = 0;
  private active = new Map<string, string>();
  readonly events: AlertEvent[] = [];
  update(drones: Drone[], pairs: Conflict[] = [], extra: { key: string; level: AlertEvent['level']; text: string; droneId?: string }[] = []) {
    const next = new Map<string, Omit<AlertEvent, 'seq' | 't' | 'acked'>>();
    for (const d of drones) for (const a of alertsOf(d)) {
      const kind = a.text.startsWith('Battery') ? 'battery' : a.text.startsWith('GPS') ? 'gps' : a.text.startsWith('Out of') ? 'link-lost' : a.text.startsWith('Near') ? 'link-weak' : 'telemetry';
      next.set(`${d.id}|${kind}`, { level: a.level, source: 'telemetry', droneId: d.id, text: a.text, active: true });
    }
    for (const c of pairs) next.set(`conflict|${c.a}|${c.b}`, { level: c.kind === 'now' ? 'crit' : 'warn', source: 'conflict', droneId: c.a, text: `${c.kind === 'now' ? 'Collision' : 'Collision risk'} with ${c.b} · ${Math.round(c.distanceM)} m` , active: true });
    for (const x of extra) next.set(x.key, { level: x.level, source: 'environment', droneId: x.droneId, text: x.text, active: true });
    for (const [key, text] of this.active) if (!next.has(key)) { const id = key.split('|')[0]; this.add('info', 'system', text, id.startsWith('D') ? id : undefined, false); }
    for (const [key, v] of next) if (!this.active.has(key)) this.add(v.level, v.source, v.text, v.droneId, true);
    this.active = new Map([...next].map(([k, v]) => [k, v.text]));
  }
  record(level: AlertEvent['level'], source: string, text: string, droneId?: string) { return this.add(level, source, text, droneId, true); }
  private add(level: AlertEvent['level'], source: string, text: string, droneId?: string, active?: boolean) {
    const e: AlertEvent = { seq: ++this.seq, t: Date.now(), level, source, text, droneId, active, acked: false };
    this.events.unshift(e); if (this.events.length > 500) this.events.length = 500;
    bus.emit('alerts:list'); return e;
  }
  ack(seq: number) { const e = this.events.find((x) => x.seq === seq); if (e) { e.acked = true; bus.emit('alerts:list'); } }
  ackAll() { this.events.forEach((x) => { x.acked = true; }); bus.emit('alerts:list'); }
  list() { return this.events; }
  unackedCrit() { return this.events.filter((x) => x.level === 'crit' && !x.acked && x.active !== false); }
}
export const alertCenter = new AlertCenter();
