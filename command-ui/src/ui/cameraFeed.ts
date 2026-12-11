/**
 * Camera giả lập của drone đang chọn: một `CesiumWidget` thứ hai (chỉ ảnh vệ tinh Esri, không địa hình,
 * requestRenderMode) đặt camera tại vị trí nội suy của drone, nhìn theo hướng bay, nghiêng xuống;
 * HUD vẽ bằng canvas phủ lên (tâm ngắm, thước hướng, độ cao, tốc độ, toạ độ điểm ngắm, giờ UTC, nhãn SIM).
 *  - EO / IR (IR = CSS filter trắng-nóng), zoom FOV 60° / 30° / 12°, ⛶ phóng to thành cửa sổ nổi kéo được.
 *  - Drone mất liên lạc → giữ khung cuối (mờ) + nhiễu "MẤT TÍN HIỆU".
 *  - Không có drone chọn quá 10 s → huỷ widget (giải phóng WebGL context); dựng lại khi chọn.
 * Đây là ảnh vệ tinh tĩnh, KHÔNG phải video thật (HUD ghi rõ "SIM").
 */
import {
  Cartesian2,
  Cartesian3,
  Cartographic,
  CesiumWidget,
  Credit,
  EllipsoidTerrainProvider,
  ImageryLayer,
  Math as CMath,
  PerspectiveFrustum,
  UrlTemplateImageryProvider,
} from 'cesium';
import { bus, el } from '../core';
import { MODE_LABEL } from '../data/types';
import { IMAGERY } from '../map/viewer';
import type { DroneStore } from '../sim/store';
import { fmtHdg, fmtLat, fmtLon, fmtUtc } from './fmt';

const FOVS = [60, 30, 12];
const FRAME_MS = 66;
const IDLE_DESTROY_MS = 10_000;

export function mountCameraFeed(root: HTMLElement, store: DroneStore, getId: () => string | null) {
  root.className = 'cam-slot';
  const feed = el('div', 'camfeed');
  const view = el('div', 'cam-view');
  const hud = el('canvas', 'cam-hud');
  const noise = el('canvas', 'cam-noise');
  const credit = el('div', 'cam-credit');
  const bar = el('div', 'cam-bar');
  const eo = el('button', 'cbtn on', 'EO');
  const ir = el('button', 'cbtn', 'IR');
  const fovBtns = FOVS.map((f, i) => {
    const b = el('button', 'cbtn', `${i === 0 ? '1' : i === 1 ? '2' : '5'}×`);
    b.title = `FOV ${f}°`;
    return b;
  });
  const big = el('button', 'cbtn', '⛶');
  big.title = 'Phóng to';
  bar.append(eo, ir, el('span', 'sep'), ...fovBtns, el('span', 'sep'), big);
  feed.append(view, hud, noise, credit, bar);
  root.append(feed);

  // cửa sổ nổi (⛶)
  const float = el('div', 'cam-float');
  float.hidden = true;
  const fHead = el('div', 'cam-float-head');
  const fTitle = el('span');
  const fClose = el('button', 'icon-btn sm', '✕');
  fClose.title = 'Thu nhỏ';
  fHead.append(fTitle, fClose);
  const fBody = el('div', 'cam-float-body');
  float.append(fHead, fBody);
  (document.getElementById('hud') ?? document.body).append(float);

  let irOn = false;
  let fov = 0;
  let widget: CesiumWidget | null = null;
  let idleSince = 0;
  let last = 0;

  const setMode = (v: boolean) => { irOn = v; eo.classList.toggle('on', !v); ir.classList.toggle('on', v); feed.classList.toggle('ir', v); };
  eo.onclick = () => setMode(false);
  ir.onclick = () => setMode(true);
  const setFov = (i: number) => { fov = i; fovBtns.forEach((b, j) => b.classList.toggle('on', j === i)); };
  fovBtns.forEach((b, i) => { b.onclick = () => setFov(i); });
  setFov(0);

  const dock = (out: boolean) => {
    float.hidden = !out;
    (out ? fBody : root).append(feed);
    big.hidden = out;
    feed.classList.toggle('big', out);
    widget?.resize();
  };
  big.onclick = () => dock(true);
  fClose.onclick = () => dock(false);
  // kéo cửa sổ nổi bằng thanh tiêu đề
  fHead.onpointerdown = (e) => {
    if (e.target === fClose) return;
    const r = float.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    fHead.setPointerCapture(e.pointerId);
    fHead.onpointermove = (m) => {
      float.style.left = `${Math.max(0, Math.min(innerWidth - r.width, m.clientX - dx))}px`;
      float.style.top = `${Math.max(0, Math.min(innerHeight - 40, m.clientY - dy))}px`;
    };
    fHead.onpointerup = () => { fHead.onpointermove = null; };
  };

  const create = () => {
    const provider = new UrlTemplateImageryProvider({ url: IMAGERY.url, maximumLevel: IMAGERY.maxLevel, credit: new Credit(IMAGERY.credit) });
    const layer = new ImageryLayer(provider);
    Object.assign(layer, { brightness: 0.95, contrast: 1.15, saturation: 0.7 });
    const w = new CesiumWidget(view, {
      baseLayer: layer,
      terrainProvider: new EllipsoidTerrainProvider(),
      requestRenderMode: true,
      maximumRenderTimeChange: Number.POSITIVE_INFINITY,
      scene3DOnly: true,
      creditContainer: credit,
      skyBox: false,
      showRenderLoopErrors: false,
    });
    w.scene.screenSpaceCameraController.enableInputs = false;
    w.scene.globe.showGroundAtmosphere = false;
    w.scene.fog.enabled = true;
    w.scene.fog.density = 0.0006;
    return w;
  };

  const sizeCanvas = (c: HTMLCanvasElement) => {
    const r = feed.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return dpr;
  };

  /** toạ độ mặt đất ở tâm khung hình */
  const center = (w: CesiumWidget): { lat: number; lon: number } | null => {
    const cv = w.scene.canvas;
    const c = w.camera.pickEllipsoid(new Cartesian2(cv.clientWidth / 2, cv.clientHeight / 2), w.scene.globe.ellipsoid);
    if (!c) return null;
    const g = Cartographic.fromCartesian(c);
    return { lat: CMath.toDegrees(g.latitude), lon: CMath.toDegrees(g.longitude) };
  };

  const drawHud = (id: string) => {
    const d = store.get(id);
    const ctx = hud.getContext('2d')!;
    const dpr = sizeCanvas(hud);
    const W = hud.width / dpr, H = hud.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!d) return;
    const col = irOn ? 'rgba(255,255,255,.92)' : 'rgba(120,255,170,.92)';
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1;
    ctx.font = `600 ${W > 500 ? 12 : 10}px "JetBrains Mono", monospace`;
    ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 3;
    const cx = W / 2, cy = H / 2;
    // tâm ngắm
    const g = Math.min(W, H) * 0.06;
    ctx.beginPath();
    ctx.moveTo(cx - g * 2, cy); ctx.lineTo(cx - g * 0.5, cy);
    ctx.moveTo(cx + g * 0.5, cy); ctx.lineTo(cx + g * 2, cy);
    ctx.moveTo(cx, cy - g * 2); ctx.lineTo(cx, cy - g * 0.5);
    ctx.moveTo(cx, cy + g * 0.5); ctx.lineTo(cx, cy + g * 2);
    ctx.stroke();
    ctx.strokeRect(cx - 2, cy - 2, 4, 4);
    // góc khung
    const k = 14, m = 8;
    ctx.beginPath();
    for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
      ctx.moveTo(x, y + sy * k); ctx.lineTo(x, y); ctx.lineTo(x + sx * k, y);
    }
    ctx.stroke();
    // thước hướng (trên)
    const span = 60, tw = W * 0.5, tx = cx - tw / 2, ty = 20;
    ctx.textAlign = 'center';
    for (let a = Math.ceil((d.headingDeg - span / 2) / 10) * 10; a <= d.headingDeg + span / 2; a += 10) {
      const x = tx + ((a - (d.headingDeg - span / 2)) / span) * tw;
      const big = a % 30 === 0;
      ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x, ty + (big ? 7 : 4)); ctx.stroke();
      if (big) ctx.fillText(String(((a % 360) + 360) % 360).padStart(3, '0'), x, ty + 18);
    }
    ctx.beginPath(); ctx.moveTo(cx, ty - 2); ctx.lineTo(cx - 4, ty - 8); ctx.lineTo(cx + 4, ty - 8); ctx.closePath(); ctx.fill();
    // trái: độ cao, phải: tốc độ
    ctx.textAlign = 'left';
    ctx.fillText(`ALT ${Math.round(d.altM)} m`, 12, cy - 6);
    ctx.fillText(`HDG ${fmtHdg(d.headingDeg)}`, 12, cy + 10);
    ctx.textAlign = 'right';
    ctx.fillText(`SPD ${(d.speedMs * 3.6).toFixed(0)} km/h`, W - 12, cy - 6);
    ctx.fillText(`FOV ${FOVS[fov]}°`, W - 12, cy + 10);
    // trên trái / phải
    ctx.textAlign = 'left';
    ctx.fillText(`${irOn ? 'IR WHT' : 'EO'} · ${d.callsign}`, 12, 18);
    ctx.textAlign = 'right';
    const blink = Math.floor(performance.now() / 600) % 2 === 0;
    ctx.fillText(`${store.live ? (blink ? '● ' : '  ') + 'SIM' : 'REPLAY · SIM'}`, W - 12, 18);
    // dưới: toạ độ điểm ngắm, chế độ, giờ
    const c = widget ? center(widget) : null;
    ctx.textAlign = 'left';
    ctx.fillText(c ? `TGT ${fmtLat(c.lat)} ${fmtLon(c.lon)}` : 'TGT —', 12, H - 12);
    ctx.textAlign = 'right';
    ctx.fillText(`${MODE_LABEL[d.mode]} · ${fmtUtc(new Date(store.now()))}`, W - 12, H - 12);
  };

  const drawNoise = () => {
    const ctx = noise.getContext('2d')!;
    const w = 160, h = 90;
    if (noise.width !== w) { noise.width = w; noise.height = h; }
    const img = ctx.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 150;
    }
    ctx.putImageData(img, 0, 0);
  };

  const frame = (t: number) => {
    requestAnimationFrame(frame);
    if (t - last < FRAME_MS) return;
    last = t;
    const id = getId();
    const visible = !!id && (feed.isConnected && feed.offsetParent !== null);
    if (!id) {
      if (widget && idleSince && t - idleSince > IDLE_DESTROY_MS) { widget.destroy(); widget = null; view.replaceChildren(); credit.replaceChildren(); }
      idleSince ||= t;
      if (!float.hidden) dock(false);
      return;
    }
    idleSince = 0;
    if (!visible) return;
    widget ??= create();
    const d = store.get(id);
    const lost = d?.status === 'lost';
    feed.classList.toggle('lost', lost);
    if (lost) drawNoise();
    const p = store.interp(id);
    if (d && p && !lost) {
      const cam = widget.camera;
      const alt = Math.max(p.altM, 3);
      cam.setView({
        destination: Cartesian3.fromDegrees(p.lon, p.lat, alt),
        orientation: { heading: CMath.toRadians(d.headingDeg), pitch: CMath.toRadians(alt < 25 ? -8 : -35), roll: 0 },
      });
      (cam.frustum as PerspectiveFrustum).fov = CMath.toRadians(FOVS[fov]);
      widget.scene.requestRender();
    }
    fTitle.textContent = d ? `CAMERA · ${d.callsign} · ${d.id}` : 'CAMERA';
    drawHud(id);
  };
  requestAnimationFrame(frame);
  bus.on('select', () => { last = 0; });
}
