// Hai vệt bánh xích dẫn tới xe tăng. Đường tâm lấy từ GAP.PTS — cùng nguồn với mask cây và ray bay.
import { THERMAL, TRACK, gapMaskPts } from '../config.js';
import { addStrip, frames, geoFrom, poly } from './frontline.js';

export function buildTracks({ THREE, scene, heightAt, target, low }) {
  const group = new THREE.Group();
  group.name = 'tank_tracks';
  scene.add(group);

  const pts = gapMaskPts(target).map((p) => [p.x, p.z]);
  // kéo thêm một đoạn từ HOLD về phía thân xe, cắt trước vỏ xe (END_R)
  const hold = pts[pts.length - 1];
  const dx = target.x - hold[0], dz = target.z - hold[1];
  const len = Math.hypot(dx, dz) || 1;
  pts.push([target.x - dx / len * TRACK.END_R, target.z - dz / len * TRACK.END_R]);

  const fr = frames(pts, TRACK.STEP);
  const mk = (verts, idx, color, name, opacity = 1) => {
    const mat = new THREE.MeshLambertMaterial(poly({
      color, side: THREE.DoubleSide, transparent: opacity < 1, opacity,
    }));
    const m = new THREE.Mesh(geoFrom(verts, idx), mat);
    m.name = name;
    m.userData.tempC = THERMAL.GROUND;
    m.castShadow = false;
    m.receiveShadow = false;
    group.add(m);
    return m;
  };

  // quầng đất ẩm rộng, mờ — giúp đọc được vết từ độ cao 110 m
  const hv = [], hi = [];
  addStrip(fr, [[-1.6, 0], [1.6, 0]], 1, TRACK.Y - 0.015, heightAt, hv, hi);
  mk(hv, hi, 0x5b4a38, 'tank_track_halo', low ? 0.28 : 0.38);

  // hai rãnh song song, cách GAUGE, mỗi rãnh rộng RUT_W
  for (const center of [-TRACK.GAUGE / 2, TRACK.GAUGE / 2]) {
    const v = [], ix = [];
    addStrip(fr, [[center - TRACK.RUT_W / 2, 0], [center + TRACK.RUT_W / 2, 0]], 1, TRACK.Y, heightAt, v, ix);
    mk(v, ix, 0x332a21, `tank_track_rut_${center < 0 ? 'l' : 'r'}`);
  }
  return group;
}
