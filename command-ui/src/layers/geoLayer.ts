/**
 * Ukraine geography layer — after rassvet-tracker `eovi-demo/src/layers/defs/geo.ts` (app layout):
 *  - `ua`: Ukraine outline (including Crimea) in a neutral solid colour, no glow;
 *  - `oblasts`: borders + names of the 27 oblasts (geoBoundaries UKR ADM1, `src/data/ua-admin.json`);
 *  - `cities`: major cities.
 * Each group is its own CustomDataSource → toggled via `ds.show`; opacity: reassign constant colours (no CallbackProperty
 * for hundreds of static polylines). Source: © OpenStreetMap contributors (ODbL) via geoBoundaries.
 */
import { Color, ColorMaterialProperty, ConstantProperty, Credit, CustomDataSource, type Entity, type Viewer } from 'cesium';
import { bus } from '../core';
import uaAdmin from '../data/ua-admin.json';
import { lbl, line, outline, P } from './fx';
import { layers, type LayerId } from './layerState';

interface Oblast { name: string; iso: string; label: [number, number]; lines: [number, number][][] }

import { CITIES } from '../data/cities';
export { CITIES };

const shortName = (n: string) => n.replace(/ Oblast$/, '').replace('Autonomous Republic of Crimea', 'Crimea')
  .replace('Odessa', 'Odesa').replace('Zaporizhia', 'Zaporizhzhia').toUpperCase();

/** Remember each entity's original colour so opacity can be applied. */
type Tinted = { e: Entity; line?: Color; label?: Color; point?: Color };

export class GeoLayer {
  private ds = {} as Record<'ua' | 'oblasts' | 'cities', CustomDataSource>;
  private tinted: Record<string, Tinted[]> = { ua: [], oblasts: [], cities: [] };

  constructor(viewer: Viewer) {
    viewer.creditDisplay.addStaticCredit(new Credit(uaAdmin.attribution));
    for (const id of ['ua', 'oblasts', 'cities'] as const) {
      this.ds[id] = new CustomDataSource(`geo-${id}`);
      void viewer.dataSources.add(this.ds[id]);
    }

    // Ukraine outline: SOLID colour (alpha 1) — a translucent line blends with the basemap, dark over land, pale over sea (eovi-demo note)
    const UA = Color.fromCssColorString('#8fb2c8');
    const ec0 = this.ds.ua.entities;
    const before = ec0.values.length;
    outline(ec0, uaAdmin.ua as any, UA, 4000, 2, 0);
    for (const e of ec0.values.slice(before)) this.tinted.ua.push({ e, line: UA });

    const LINE = Color.fromCssColorString('#8fa6b6').withAlpha(0.45);
    const TXT = Color.fromCssColorString('#7f97a8');
    const ec1 = this.ds.oblasts.entities;
    for (const o of uaAdmin.oblasts as Oblast[]) {
      for (const r of o.lines) this.tinted.oblasts.push({ e: line(ec1, r.map(([lon, lat]) => P(lon, lat, 3500)), LINE, 1, 0, 4e6), line: LINE });
      if (o.name === 'Kyiv' || o.name === 'Sevastopol') continue; // city label already exists
      this.tinted.oblasts.push({ e: lbl(ec1, P(o.label[0], o.label[1], 4000), shortName(o.name), TXT, { size: 10, center: true, far: 2.2e6, near: 1.2e5 }), label: TXT });
    }

    const CITY = Color.fromCssColorString('#e8f6ff');
    const ec2 = this.ds.cities.entities;
    for (const [n, lon, lat] of CITIES) {
      this.tinted.cities.push({ e: ec2.add({ position: P(lon, lat, 5000), point: { pixelSize: 4, color: CITY, outlineColor: Color.BLACK, outlineWidth: 1 } }), point: CITY });
      this.tinted.cities.push({ e: lbl(ec2, P(lon, lat, 5000), n, CITY, { dx: 7, dy: -7, size: 11, far: 3.5e6 }), label: CITY });
    }

    const sync = (id?: LayerId | null) => {
      for (const k of ['ua', 'oblasts', 'cities'] as const) if (!id || id === k) this.apply(k);
    };
    bus.on('layers', sync);
    sync();
  }

  private apply(id: 'ua' | 'oblasts' | 'cities') {
    this.ds[id].show = layers.on(id);
    const a = layers.opacity(id);
    for (const t of this.tinted[id]) {
      if (t.line && t.e.polyline) t.e.polyline.material = new ColorMaterialProperty(t.line.withAlpha(t.line.alpha * a));
      if (t.label && t.e.label) {
        t.e.label.fillColor = new ConstantProperty(t.label.withAlpha(t.label.alpha * a));
        t.e.label.outlineColor = new ConstantProperty(Color.BLACK.withAlpha(a));
      }
      if (t.point && t.e.point) t.e.point.color = new ConstantProperty(t.point.withAlpha(t.point.alpha * a));
    }
  }
}
