/**
 * Lớp địa lý Ukraine — theo rassvet-tracker `eovi-demo/src/layers/defs/geo.ts` (bố cục app):
 *  - `ua`: viền Ukraine (gồm Crimea) màu đặc trung tính, không glow;
 *  - `oblasts`: ranh giới + tên 27 oblast (geoBoundaries UKR ADM1, `src/data/ua-admin.json`);
 *  - `cities`: thành phố chính.
 * Mỗi nhóm là một CustomDataSource riêng → bật/tắt bằng `ds.show`; độ mờ: gán lại màu hằng (không dùng CallbackProperty
 * cho hàng trăm polyline tĩnh). Nguồn: © OpenStreetMap contributors (ODbL) via geoBoundaries.
 */
import { Color, ColorMaterialProperty, ConstantProperty, Credit, CustomDataSource, type Entity, type Viewer } from 'cesium';
import { bus } from '../core';
import uaAdmin from '../data/ua-admin.json';
import { lbl, line, outline, P } from './fx';
import { layers, type LayerId } from './layerState';

interface Oblast { name: string; iso: string; label: [number, number]; lines: [number, number][][] }

export const CITIES: [string, number, number][] = [
  ['KYIV', 30.52, 50.45], ['KHARKIV', 36.23, 49.99], ['DNIPRO', 35.05, 48.46], ['ODESA', 30.73, 46.48], ['LVIV', 24.03, 49.84],
  ['ZAPORIZHZHIA', 35.14, 47.84], ['MYKOLAIV', 31.99, 46.97], ['CHERNIHIV', 31.29, 51.49], ['SUMY', 34.8, 50.91], ['VINNYTSIA', 28.47, 49.23],
];

const shortName = (n: string) => n.replace(/ Oblast$/, '').replace('Autonomous Republic of Crimea', 'Crimea')
  .replace('Odessa', 'Odesa').replace('Zaporizhia', 'Zaporizhzhia').toUpperCase();

/** Ghi nhớ màu gốc của từng entity để áp độ mờ. */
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

    // viền Ukraine: màu ĐẶC (alpha 1) — bán trong suốt pha với nền làm biên trên đất đậm, trên biển nhạt (ghi chú eovi-demo)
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
      if (o.name === 'Kyiv' || o.name === 'Sevastopol') continue; // nhãn thành phố đã có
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
