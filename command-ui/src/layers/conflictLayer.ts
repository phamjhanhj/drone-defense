import { Cartesian3, Color, CustomDataSource, PolylineDashMaterialProperty, type Viewer } from 'cesium';
import { bus } from '../core';
import type { Conflict } from '../sim/conflict';
import type { DroneStore } from '../sim/store';
import { layers } from './layerState';

export class ConflictLayer {
  readonly ds = new CustomDataSource('conflicts');
  constructor(viewer: Viewer, private store: DroneStore) {
    void viewer.dataSources.add(this.ds);
    bus.on('conflicts', (items: Conflict[]) => this.sync(items));
    const sync = () => { this.ds.show = layers.on('conflicts'); };
    bus.on('layers', sync);
    sync();
  }
  private sync(items: Conflict[]) {
    this.ds.entities.removeAll(); if (!layers.on('conflicts')) return;
    for (const c of items) {
      const a = this.store.tracks.get(c.a)?.cur, b = this.store.tracks.get(c.b)?.cur; if (!a || !b) continue;
      this.ds.entities.add({ id: `conflict:${c.a}:${c.b}`, position: Cartesian3.fromDegrees((a.lon + b.lon) / 2, (a.lat + b.lat) / 2, (a.altM + b.altM) / 2), polyline: { positions: [Cartesian3.fromDegrees(a.lon, a.lat, a.altM), Cartesian3.fromDegrees(b.lon, b.lat, b.altM)], width: 3, material: new PolylineDashMaterialProperty({ color: Color.RED, dashLength: 10 }) }, label: { text: `${Math.round(c.distanceM)} m`, font: '600 11px "JetBrains Mono"', fillColor: Color.RED, outlineColor: Color.BLACK, outlineWidth: 3 } });
    }
  }
}
