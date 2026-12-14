/**
 * Callout HTML nổi trên bản đồ (kiểu ảnh tham chiếu): thẻ UAV đang chọn (ID + pin), thẻ khu vực (COVERAGE / ETA),
 * LAUNCH SITE (căn cứ) và WEATHER MONITORING (gió / liên kết) của khu vực đang xem. Chỉ vẽ tối đa 4 thẻ,
 * vị trí cập nhật mỗi frame (`scene.postRender`); ẩn khi ra ngoài màn hình hoặc nằm sau địa cầu.
 */
import { Cartesian2, Cartesian3, SceneTransforms, type Viewer } from 'cesium';
import { bus, el, state } from '../core';
import { STATUS_HEX } from '../data/types';
import { zoneById } from '../data/zones';
import { distanceM, destination } from '../sim/geo';
import type { DroneStore } from '../sim/store';
import { windAt } from '../sim/weather';
import { batteryHex } from './fmt';

interface Co { root: HTMLElement; set(html: HTMLElement[]): void; place(lon: number, lat: number, h: number): void; hide(): void }

function makeCallout(host: HTMLElement, viewer: Viewer, cls: string, stem: number, color: string): Co {
  const root = el('div', `co ${cls} hid`);
  root.style.setProperty('--c', color);
  const s = el('div', 'stem');
  s.style.top = `-${stem}px`; s.style.height = `${stem}px`;
  const dotp = el('i', 'dotp');
  const cc = el('div', 'cc');
  cc.style.bottom = `${stem}px`;
  root.append(s, dotp, cc);
  host.append(root);
  const scratch = new Cartesian2();
  return {
    root,
    set: (nodes) => cc.replaceChildren(...nodes),
    place(lon, lat, h) {
      const p = Cartesian3.fromDegrees(lon, lat, h);
      const w = SceneTransforms.worldToWindowCoordinates(viewer.scene, p, scratch);
      // điểm nằm sau địa cầu: pháp tuyến tại điểm quay ngược hướng camera
      const cam = viewer.camera.positionWC;
      const n = Cartesian3.normalize(p, new Cartesian3());
      const toCam = Cartesian3.subtract(cam, p, new Cartesian3());
      const front = Cartesian3.dot(n, toCam) > 0;
      const cv = viewer.scene.canvas;
      if (!w || !front || w.x < -20 || w.y < -20 || w.x > cv.clientWidth + 20 || w.y > cv.clientHeight + 20) { root.classList.add('hid'); return; }
      root.classList.remove('hid');
      root.style.transform = `translate(${w.x.toFixed(1)}px, ${w.y.toFixed(1)}px)`;
    },
    hide: () => root.classList.add('hid'),
  };
}

const SHOW_UAV_CARD = false;
const row = (k: string, v: string) => { const r = el('div', 'r'); r.append(el('span', '', k), el('b', '', v)); return r; };
const head = (t: string) => el('h4', '', t);

export function mountCallouts(host: HTMLElement, viewer: Viewer, store: DroneStore, deps: { coverPct(id: string): number | null }) {
  const uav = makeCallout(host, viewer, 'uav', 44, '#ff6a1f');
  const zone = makeCallout(host, viewer, 'zone', 70, '#ff6a1f');
  const site = makeCallout(host, viewer, 'site', 56, '#5fe0c0');
  const wx = makeCallout(host, viewer, 'wx', 56, '#8bd450');

  let lastText = 0;
  const frame = () => {
    const d = state.selected ? store.get(state.selected) : undefined;
    const zid = d?.zoneId ?? state.zoneFilter;
    const z = zid ? zoneById(zid) : undefined;
    const now = performance.now();
    const refresh = now - lastText > 500;
    if (refresh) lastText = now;

    // Thẻ UAV (ID + pin) che mất drone → tắt; tên + độ cao đã có nhãn "CALLSIGN · xxx m" ngay trên drone (droneLayer.ts).
    if (SHOW_UAV_CARD && d) {
      const p = store.interp(d.id);
      if (p) {
        if (refresh) {
          const tag = el('div', 'tag'); tag.style.setProperty('--c', STATUS_HEX[d.status]);
          tag.append(el('span', '', '✈'), el('span', '', 'UAV'));
          const id = el('div', 'id'); id.append(el('span', '', `ID ${d.callsign}`), el('small', '', `${d.batteryPct.toFixed(0)}% · ${Math.round(d.altM)} m`));
          id.style.color = batteryHex(d.batteryPct);
          uav.set([tag, id]);
          uav.root.style.setProperty('--c', STATUS_HEX[d.status]);
        }
        uav.place(p.lon, p.lat, p.altM);
      } else uav.hide();
    } else uav.hide();

    if (z) {
      if (refresh) {
        const cov = deps.coverPct(z.id);
        const eta = d && d.speedMs > 0.5 ? `${Math.max(1, Math.round(distanceM(d, z.center) / d.speedMs / 60))} MIN` : '—';
        zone.set([head(`${z.name}`), row('COVERAGE', cov === null ? '…' : `${Math.round(cov)}%`), row('ETA', eta)]);
        site.set([head('LAUNCH SITE'), row('DATA SYNC', 'ACTIVE ✓'), row('SYSTEMS', 'NOMINAL')]);
        const w = windAt(z.id);
        const risk = w.speedMs < 8 ? 'LOW' : w.speedMs < 12 ? 'MEDIUM' : 'HIGH';
        const bad = store.list().some((x) => x.zoneId === z.id && x.link !== 'good' && x.status === 'airborne');
        wx.set([head('WEATHER MONITORING'), row('WIND RISK', `${risk} · ${w.speedMs.toFixed(0)} m/s`), row('LINK', bad ? 'DEGRADED' : 'STABLE')]);
      }
      zone.place(z.center.lon, z.center.lat, 0);
      site.place(z.base.lon, z.base.lat, 0);
      const e = destination(z.center, 90, z.radiusM * 0.9);
      wx.place(e.lon, e.lat, 0);
    } else { zone.hide(); site.hide(); wx.hide(); }
  };
  viewer.scene.postRender.addEventListener(frame);
  const reset = () => { lastText = 0; };
  bus.on('select', reset);
  bus.on('zone', reset);
}
