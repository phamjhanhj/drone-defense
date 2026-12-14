/**
 * Sensor coverage over the last 15 minutes (computed at the viewed time — LIVE or REPLAY):
 *  - Web Worker (`coverage/worker.ts`, after `eovi-demo/src/coverage/pool.ts`) computes the cell grid every `INTERVAL_MS`;
 *  - one ground-draped rectangle per zone with a canvas image (1 px = 1 cell): green = scanned, red = gaps;
 *  - coverage % is used for zone labels and the zone list (even when the layer is off).
 */
import {
  CallbackProperty,
  Color,
  ConstantProperty,
  CustomDataSource,
  ImageMaterialProperty,
  Rectangle,
  type Entity,
  type Viewer,
} from 'cesium';
import { bus } from '../core';
import { CELL, type CoverJob, type CoverResult } from '../coverage/compute';
import { ZONES } from '../data/zones';
import type { DroneStore } from '../sim/store';
import { layers } from './layerState';

export const COVER_WINDOW_MS = 15 * 60_000;
const CELL_M = 500;
const INTERVAL_MS = 5_000;

export class CoverageLayer {
  readonly ds = new CustomDataSource('coverage');
  private results = new Map<string, CoverResult>();
  private rects = new Map<string, Entity>();
  private worker: Worker | null = null;
  private seq = 0;
  private busy = false;
  private pending = false;

  constructor(viewer: Viewer, private store: DroneStore) {
    void viewer.dataSources.add(this.ds);
    const sync = () => { this.ds.show = layers.on('coverage'); };
    bus.on('layers', sync);
    sync();
    try {
      this.worker = new Worker(new URL('../coverage/worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (ev: MessageEvent<{ id: number; result?: CoverResult[]; error?: string }>) => {
        this.busy = false;
        if (ev.data.error) console.warn('[coverage]', ev.data.error);
        else if (ev.data.id === this.seq && ev.data.result) this.draw(ev.data.result);
        if (this.pending) { this.pending = false; this.run(); }
      };
    } catch (e) {
      console.warn('[coverage] worker unavailable:', e);
    }
    setInterval(() => this.run(), INTERVAL_MS);
    // scrubbing time: recompute right away (debounce consecutive drags)
    let t: ReturnType<typeof setTimeout> | null = null;
    bus.on('time', () => { if (t) clearTimeout(t); t = setTimeout(() => this.run(), 250); });
    setTimeout(() => this.run(), 1500);
  }

  pct(id: string): number | null {
    return this.results.get(id)?.pct ?? null;
  }

  private run() {
    if (!this.worker) return;
    if (this.busy) { this.pending = true; return; }
    const job: CoverJob = {
      zones: ZONES.map((z) => ({ id: z.id, lat: z.center.lat, lon: z.center.lon, radiusM: z.radiusM })),
      samples: this.store.scanSamples(COVER_WINDOW_MS),
      cellM: CELL_M,
    };
    this.busy = true;
    this.worker.postMessage({ id: ++this.seq, job }, [job.samples.buffer]);
  }

  private draw(res: CoverResult[]) {
    for (const r of res) {
      this.results.set(r.id, r);
      const cv = document.createElement('canvas');
      cv.width = cv.height = r.n;
      const g = cv.getContext('2d')!;
      const img = g.createImageData(r.n, r.n);
      for (let i = 0; i < r.mask.length; i++) {
        const v = r.mask[i], o = i * 4;
        if (v === CELL.gap) { img.data[o] = 255; img.data[o + 1] = 75; img.data[o + 2] = 75; img.data[o + 3] = 70; }
        else if (v === CELL.covered) { img.data[o] = 62; img.data[o + 1] = 229; img.data[o + 2] = 143; img.data[o + 3] = 150; }
      }
      g.putImageData(img, 0, 0);
      let e = this.rects.get(r.id);
      if (!e) {
        e = this.ds.entities.add({
          id: `cover:${r.id}`,
          rectangle: {
            coordinates: Rectangle.fromDegrees(r.west, r.south, r.east, r.north),
            material: new ImageMaterialProperty({
              image: cv,
              transparent: true,
              color: new CallbackProperty(() => Color.WHITE.withAlpha(layers.opacity('coverage')), false) as any,
            }),
          },
        });
        this.rects.set(r.id, e);
      } else {
        (e.rectangle!.material as ImageMaterialProperty).image = new ConstantProperty(cv);
      }
    }
    bus.emit('coverage');
  }
}
