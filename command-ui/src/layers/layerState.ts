/**
 * Map layer state (on/off + opacity) and basemap / terrain — the single source for the LAYERS panel and the layers.
 * Modelled on rassvet-tracker `eovi-demo/src/layers/manager.ts` (layer groups, exclusive group for the basemap, opacity) but simplified:
 * layers read `layers.on(id)` / `layers.alpha(id)` themselves (CallbackProperty) or listen to the `layers` event on the bus.
 * Persisted to localStorage to keep the selection between sessions.
 */
import { bus } from '../core';

export type LayerId = 'ua' | 'oblasts' | 'cities' | 'zones' | 'domes' | 'coverage' | 'trails' | 'links' | 'footprints' | 'conflicts' | 'weather';
export type BaseMode = 'auto' | 'dark' | 'imagery' | 'night';

export interface LayerDef { id: LayerId; name: string; group: string; color: string; on: boolean; opacity: number; hint?: string }

export const LAYER_DEFS: LayerDef[] = [
  { id: 'ua', name: 'Ukraine border', group: 'GEOGRAPHY', color: '#8fb2c8', on: true, opacity: 1 },
  { id: 'oblasts', name: 'Oblast borders', group: 'GEOGRAPHY', color: '#7f97a8', on: true, opacity: 0.8 },
  { id: 'cities', name: 'Cities', group: 'GEOGRAPHY', color: '#e8f6ff', on: true, opacity: 1 },
  { id: 'zones', name: 'Surveillance zones', group: 'SURVEILLANCE', color: '#ff6a1f', on: true, opacity: 1 },
  { id: 'domes', name: 'Radio range domes', group: 'SURVEILLANCE', color: '#5fe0c0', on: true, opacity: 0.8, hint: 'Radio range of each base' },
  { id: 'coverage', name: 'Sensor coverage (15 min)', group: 'SURVEILLANCE', color: '#8bd450', on: false, opacity: 0.8, hint: 'Green = scanned, red = gaps' },
  { id: 'weather', name: 'Weather / wind', group: 'SURVEILLANCE', color: '#ff6a1f', on: true, opacity: 1 },
  { id: 'trails', name: 'Flight trails', group: 'DRONE', color: '#3ee58f', on: true, opacity: 1 },
  { id: 'links', name: 'Data links', group: 'DRONE', color: '#ffffff', on: true, opacity: 1, hint: 'Selected drone / zone being filtered' },
  { id: 'footprints', name: 'Scan footprints', group: 'DRONE', color: '#3ee58f', on: true, opacity: 1 },
  { id: 'conflicts', name: 'Flight conflicts', group: 'DRONE', color: '#ff4b4b', on: true, opacity: 1, hint: 'Links two drones that are too close' },
];

export const BASE_LABEL: Record<BaseMode, string> = {
  auto: 'Auto (dark → satellite imagery when zoomed in)',
  dark: 'Dark map · Esri Dark Gray',
  imagery: 'Satellite imagery · Esri World Imagery',
  night: 'Night · NASA Black Marble',
};

const KEY = 'swarm.layers.v1';

interface Saved { layers: Partial<Record<LayerId, { on: boolean; opacity: number }>>; base: BaseMode; baseAlpha: number; terrain: boolean }

function load(): Saved | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; }
}

const st = new Map<LayerId, { on: boolean; opacity: number }>();
const saved = typeof localStorage !== 'undefined' ? load() : null;
for (const d of LAYER_DEFS) st.set(d.id, { on: saved?.layers?.[d.id]?.on ?? d.on, opacity: saved?.layers?.[d.id]?.opacity ?? d.opacity });

export const view = {
  base: (saved?.base ?? 'auto') as BaseMode,
  baseAlpha: saved?.baseAlpha ?? 1,
  terrain: saved?.terrain ?? false,
};

function save() {
  try {
    const out: Saved = { layers: Object.fromEntries(st), base: view.base, baseAlpha: view.baseAlpha, terrain: view.terrain };
    localStorage.setItem(KEY, JSON.stringify(out));
  } catch { /* private mode / quota exceeded: ignore */ }
}

export const layers = {
  on: (id: LayerId) => st.get(id)!.on,
  /** effective opacity (0 when off) */
  alpha: (id: LayerId) => { const s = st.get(id)!; return s.on ? s.opacity : 0; },
  opacity: (id: LayerId) => st.get(id)!.opacity,
  set(id: LayerId, patch: Partial<{ on: boolean; opacity: number }>) {
    Object.assign(st.get(id)!, patch);
    save();
    bus.emit('layers', id);
  },
  setBase(mode: BaseMode) { view.base = mode; save(); bus.emit('basemap'); },
  setBaseAlpha(a: number) { view.baseAlpha = a; save(); bus.emit('basemap'); },
  setTerrain(on: boolean) { view.terrain = on; save(); bus.emit('terrain', on); },
  reset() {
    for (const d of LAYER_DEFS) st.set(d.id, { on: d.on, opacity: d.opacity });
    view.base = 'auto'; view.baseAlpha = 1; view.terrain = false;
    save();
    bus.emit('layers', null); bus.emit('basemap'); bus.emit('terrain', false);
  },
};
