/**
 * Bảng LỚP (trái, dưới top bar) — theo ngăn LAYERS của rassvet-tracker (`eovi-demo/src/ui/layerPanel.ts`):
 * nhóm lớp, radio cho nền (exclusive), checkbox + chấm màu + slider độ mờ cho từng lớp, trạng thái tải địa hình, nút đặt lại.
 * Dựng DOM một lần; cập nhật trạng thái tại chỗ (kéo slider không bị vẽ lại giữa chừng).
 */
import { bus, el } from '../core';
import { BASE_LABEL, LAYER_DEFS, layers, view, type BaseMode, type LayerId } from '../layers/layerState';
import type { TerrainStatus } from '../map/viewer';
import { drawerOpen, openDrawer, registerDrawer } from './drawer';

const TERRAIN_TXT: Record<TerrainStatus, string> = { off: '', loading: 'LOADING', on: '', error: 'ERROR' };

export function mountLayerPanel(root: HTMLElement, toggleBtn: HTMLElement, map: { baseShown(): string; terrainStatus(): TerrainStatus }) {
  const head = el('h3');
  const reset = el('button', 'btn sm', 'RESET');
  reset.onclick = () => layers.reset();
  const close = el('button', 'icon-btn sm', '✕');
  close.onclick = () => openDrawer(null);
  const tools = el('span', 'tools');
  tools.append(reset, close);
  head.append(el('span', '', 'MAP LAYERS'), tools);
  const body = el('div', 'lp-body');
  root.append(head, body);

  // ----- nền -----
  body.append(el('div', 'lg', 'BASEMAP'));
  const radios = new Map<BaseMode, HTMLInputElement>();
  for (const m of Object.keys(BASE_LABEL) as BaseMode[]) {
    const row = el('label', 'lr');
    const r = el('input');
    r.type = 'radio'; r.name = 'base'; r.value = m;
    r.onchange = () => layers.setBase(m);
    radios.set(m, r);
    row.append(r, el('span', 'nm', BASE_LABEL[m]));
    body.append(row);
  }
  const baseOp = el('label', 'lr sub');
  const baseSlider = el('input');
  baseSlider.type = 'range'; baseSlider.min = '0.2'; baseSlider.max = '1'; baseSlider.step = '0.05';
  baseSlider.oninput = () => layers.setBaseAlpha(Number(baseSlider.value));
  const baseNow = el('small', 'muted');
  baseOp.append(el('span', 'nm', 'Basemap brightness'), baseSlider);
  body.append(baseOp, baseNow);

  // ----- địa hình -----
  body.append(el('div', 'lg', 'TERRAIN'));
  const tRow = el('label', 'lr');
  const tChk = el('input');
  tChk.type = 'checkbox';
  tChk.onchange = () => layers.setTerrain(tChk.checked);
  const tStat = el('span', 'ld');
  tRow.append(tChk, el('span', 'nm', '3D terrain · ArcGIS World Elevation'), tStat);
  tRow.title = 'When enabled, drone flight altitude is measured above ground level (AGL)';
  body.append(tRow);

  // ----- các lớp -----
  const rows = new Map<LayerId, { chk: HTMLInputElement; sl: HTMLInputElement }>();
  let group = '';
  for (const d of LAYER_DEFS) {
    if (d.group !== group) { group = d.group; body.append(el('div', 'lg', group)); }
    const row = el('label', 'lr');
    if (d.hint) row.title = d.hint;
    const chk = el('input');
    chk.type = 'checkbox';
    chk.onchange = () => layers.set(d.id, { on: chk.checked });
    const dot = el('i', 'dot');
    dot.style.background = d.color;
    dot.style.color = d.color;
    const sl = el('input');
    sl.type = 'range'; sl.min = '0'; sl.max = '1'; sl.step = '0.05';
    sl.title = 'Opacity';
    sl.oninput = () => layers.set(d.id, { opacity: Number(sl.value) });
    row.append(chk, dot, el('span', 'nm', d.name), sl);
    rows.set(d.id, { chk, sl });
    body.append(row);
  }

  const render = () => {
    for (const [m, r] of radios) r.checked = view.base === m;
    if (document.activeElement !== baseSlider) baseSlider.value = String(view.baseAlpha);
    const shown = map.baseShown();
    baseNow.textContent = shown === 'natural' ? '⚠ Basemap tiles failed to load — using local Natural Earth'
      : view.base === 'auto' ? `Showing: ${shown === 'imagery' ? 'satellite imagery' : 'dark map'}` : '';
    tChk.checked = view.terrain;
    const ts = map.terrainStatus();
    tStat.textContent = TERRAIN_TXT[ts];
    tStat.classList.toggle('err', ts === 'error');
    for (const d of LAYER_DEFS) {
      const r = rows.get(d.id)!;
      r.chk.checked = layers.on(d.id);
      if (document.activeElement !== r.sl) r.sl.value = String(layers.opacity(d.id));
      r.sl.disabled = !layers.on(d.id);
    }
  };
  registerDrawer('layers', root, toggleBtn, render);
  for (const ev of ['layers', 'basemap', 'terrain', 'terrain:status']) bus.on(ev, () => { if (drawerOpen('layers')) render(); });
  // chế độ auto: nền đang hiện đổi theo zoom
  setInterval(() => { if (drawerOpen('layers')) render(); }, 1000);
  render();
}
