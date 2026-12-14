// Tiền tuyến phía nhà: hào, bao cát, hầm, hố cối, rào thép gai, đường mòn, hố bom.
// Toàn bộ procedural; vùng x ∈ [-700,-120], z ∈ [60,190].
import * as THREE from 'three';
import { THERMAL } from '../config.js';

export const FRONT = { x0: -700, x1: -120, z0: 60, z1: 190 };
export const inFrontline = (x, z, pad = 0) =>
  x > FRONT.x0 - pad && x < FRONT.x1 + pad && z > FRONT.z0 - pad && z < FRONT.z1 + pad;

// Helper dùng chung cho tiền tuyến và vết bánh xích: dải bám theo heightAt().
export const poly = (o) => ({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o });

// lấy mẫu polyline theo bước đều, trả về frame {x,z,tx,tz,nx,nz}; n = (-tz, tx)
export const frames = (pts, step) => {
  const p = [{ x: pts[0][0], z: pts[0][1] }];
  let need = step;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    let d = 0;
    while (d + need <= len) { d += need; const t = d / len; p.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t }); need = step; }
    need -= len - d;
  }
  for (let i = 0; i < p.length; i++) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    p[i].tx = (b.x - a.x) / l; p[i].tz = (b.z - a.z) / l; p[i].nx = -p[i].tz; p[i].nz = p[i].tx;
  }
  return p;
};

export const geoFrom = (verts, idx) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
};

// profile = [[offset, height], ...]; ghi thêm vào verts/idx
export const addStrip = (fr, profile, side, yBase, heightAt, verts, idx) => {
  const k = profile.length, base = verts.length / 3;
  fr.forEach((f, i) => {
    for (const [o, h] of profile) {
      const x = f.x + side * f.nx * o, z = f.z + side * f.nz * o;
      verts.push(x, heightAt(x, z) + yBase + h, z);
    }
    if (i < fr.length - 1) {
      for (let j = 0; j < k - 1; j++) {
        const a = base + i * k + j, b = a + k;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  });
};

export function buildFrontline({ THREE, scene, heightAt, rng, quality = 'high' }) {
  const low = quality === 'low';
  const R = rng;
  const G = THERMAL.GROUND;
  const group = new THREE.Group(); group.name = 'frontline';
  scene.add(group);
  const dm = new THREE.Object3D();

  const mk = (geo, mat, name, temp, cast = !low, recv = true) => {
    const m = geo.isInstancedMesh ? geo : new THREE.Mesh(geo, mat);
    m.name = name; m.userData.tempC = temp;
    m.castShadow = cast && !low; m.receiveShadow = recv;
    group.add(m);
    return m;
  };
  const earthMat = new THREE.MeshStandardMaterial({ color: 0x6f5a40, roughness: 1, side: THREE.DoubleSide });
  const floorMat = new THREE.MeshLambertMaterial(poly({ color: 0x1f1913, side: THREE.DoubleSide }));
  const trailMat = new THREE.MeshLambertMaterial(poly({ color: 0xa8926f, side: THREE.DoubleSide }));
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x0c0a08 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4d3b28, roughness: 1 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x4a5046, roughness: .55, metalness: .5 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x5b6342, roughness: .9 });

  // ---------- helpers ----------

  // ---------- bao cát (instanced, dùng chung) ----------
  const bags = []; // {x,y,z,yaw,s}
  const bag = (x, y, z, yaw) => bags.push([x, y, z, yaw]);

  // ---------- hào ----------
  const trenches = [];
  const trenchDefs = [{ z0: 95, ph: 0 }, { z0: 160, ph: 1.7 }];
  for (const td of trenchDefs) {
    const pts = [];
    for (let i = 0, x = -690; x <= -130; x += 12, i++) {
      pts.push([x, td.z0 + (i % 2 ? 6 : -6) + 3 * Math.sin(x / 80 + td.ph)]);
    }
    trenches.push(pts);
    const fr = frames(pts, 3);
    const fv = [], fi = [];
    addStrip(fr, [[-.95, 0], [.95, 0]], 1, .14, heightAt, fv, fi);
    mk(geoFrom(fv, fi), floorMat, 'trench_floor', G, false, true);
    for (const side of [-1, 1]) {
      const v = [], ix = [];
      addStrip(fr, [[.9, .05], [1.3, 1.0], [1.9, 1.0], [3.0, .03]], side, 0, heightAt, v, ix);
      const m = mk(geoFrom(v, ix), earthMat, side < 0 ? 'parapet_front' : 'parapet_rear', G, true, true);
      m.frustumCulled = false;
    }
    // bao cát trên gờ phía trước (phía biên = -n)
    const step = low ? 1.8 : .9;
    const fb = frames(pts, step);
    fb.forEach((f, i) => {
      if (R() < .07) return;
      const yaw = -Math.atan2(f.tz, f.tx);
      for (const layer of [0, 1]) {
        const o = layer ? .45 : 0;
        const x = f.x - f.nx * 1.6 + f.tx * o + R.range(-.06, .06), z = f.z - f.nz * 1.6 + f.tz * o;
        bag(x, heightAt(x, z) + 1.02 + layer * .3, z, yaw + R.range(-.12, .12));
      }
    });
  }

  // ---------- hầm / boongke ----------
  const bunkers = [[-600, 124], [-470, 136], [-330, 112], [-210, 142]];
  const logGeo = new THREE.CylinderGeometry(.2, .2, 1, 6); logGeo.rotateX(Math.PI / 2);
  const logs = [];
  bunkers.forEach(([x, z], bi) => {
    const yc = heightAt(x, z);
    const body = mk(new THREE.BoxGeometry(5.2, 2.2, 4), new THREE.MeshStandardMaterial({ color: 0x5e4a34, roughness: 1 }), 'bunker_body', G);
    body.position.set(x, yc + .3, z);
    const mound = mk(new THREE.BoxGeometry(5.8, .6, 4.6), earthMat, 'bunker_mound', G);
    mound.position.set(x, yc + 1.7, z);
    const slit = mk(new THREE.BoxGeometry(2.6, .4, .3), darkMat, 'bunker_slit', G, false);
    slit.position.set(x, yc + .95, z - 2.0);
    const door = mk(new THREE.BoxGeometry(1.1, 1.4, .3), darkMat, 'bunker_door', G, false);
    door.position.set(x + 1.2, yc + .1, z + 2.0);
    for (let i = 0; i < 13; i++) logs.push([x - 2.7 + i * .45, yc + 2.15, z, 5.6]);
    // tường bao cát phía trước + hai bên
    for (let layer = 0; layer < 2; layer++) {
      const y = yc + .2 + layer * .3, off = layer * .5;
      for (let i = -3; i <= 3; i++) bag(x + i * 1.0 + off * .5, y, z - 2.7, 0);
      for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) bag(x + sx * 3.0, y, z - 1.6 + i * 1.0 + off * .5, Math.PI / 2);
    }
  });
  const logMesh = new THREE.InstancedMesh(logGeo, woodMat, logs.length);
  logs.forEach(([x, y, z, l], i) => { dm.position.set(x, y, z); dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, l); dm.updateMatrix(); logMesh.setMatrixAt(i, dm.matrix); });
  logMesh.frustumCulled = false;
  mk(logMesh, null, 'bunker_logs', G);

  // ---------- hố cối ----------
  const mortars = [[-650, 146], [-400, 128], [-255, 106]];
  const rod = (a, b, r, mat, name, temp) => {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const m = mk(new THREE.CylinderGeometry(r, r, len, 6), mat, name, temp);
    m.position.copy(a).addScaledVector(d, .5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return m;
  };
  mortars.forEach(([x, z], mi) => {
    const yc = heightAt(x, z);
    const floor = mk(new THREE.CircleGeometry(2.0, 18).rotateX(-Math.PI / 2), floorMat, 'mortar_floor', G, false);
    floor.position.set(x, yc + .14, z);
    const n = 14;
    for (let layer = 0; layer < 2; layer++) for (let i = 0; i < n; i++) {
      const a = (i + layer * .5) / n * Math.PI * 2;
      bag(x + Math.cos(a) * 2.35, yc + .22 + layer * .3, z + Math.sin(a) * 2.35, -Math.atan2(Math.cos(a), -Math.sin(a)));
    }
    const baseP = new THREE.Vector3(x, yc + .2, z);
    const bp = mk(new THREE.CylinderGeometry(.42, .42, .06, 10), metalMat, 'mortar_plate', G + 2);
    bp.position.copy(baseP);
    const dir = new THREE.Vector3(.12 * (mi - 1), Math.sin(1.047), -Math.cos(1.047)).normalize();
    const top = baseP.clone().addScaledVector(dir, 1.5);
    rod(baseP, top, .1, metalMat, 'mortar_tube', G + 2);
    const mid = baseP.clone().addScaledVector(dir, 1.0);
    for (const s of [-1, 1]) rod(mid, new THREE.Vector3(x + s * .6, yc + .18, z - .9), .04, metalMat, 'mortar_bipod', G + 2);
    [[-.9, .9, .2], [-.2, 1.25, -.1], [.75, 1.1, .3]].forEach(([ox, oz, r], ci) => {
      const c = mk(new THREE.BoxGeometry(.7, .42, .5), crateMat, 'ammo_crate', G);
      c.position.set(x + ox, yc + .36 + (ci === 1 ? 0 : 0), z + oz); c.rotation.y = r;
    });
  });

  // ---------- bao cát instanced ----------
  {
    const bagGeo = new THREE.IcosahedronGeometry(1, 0);
    const im = new THREE.InstancedMesh(bagGeo, bagMat, bags.length);
    const c = new THREE.Color();
    bags.forEach(([x, y, z, yaw], i) => {
      dm.position.set(x, y, z); dm.rotation.set(0, yaw, 0); dm.scale.set(.52, .2, .32); dm.updateMatrix();
      im.setMatrixAt(i, dm.matrix);
      c.setHSL(R.range(.1, .125), R.range(.28, .4), R.range(.4, .5)); im.setColorAt(i, c);
    });
    im.frustumCulled = false;
    mk(im, null, 'sandbags', G);
  }

  // ---------- rào thép gai ----------
  {
    const L = 6;
    class Helix extends THREE.Curve {
      getPoint(t, out = new THREE.Vector3()) {
        const a = t * Math.PI * 2 * 6;
        return out.set(t * L, .55 * Math.sin(a), .55 * Math.cos(a));
      }
    }
    const wireGeo = new THREE.TubeGeometry(new Helix(), low ? 28 : 42, .06, 3, false);
    const rows = [{ z: 70, ph: 0 }, { z: 74, ph: 3 }];
    const zOf = (x, r) => r.z + 3 * Math.sin(x / 90 + r.ph);
    const segs = [];
    for (const r of rows) for (let x = FRONT.x0 + 5 + r.ph; x < FRONT.x1 - 6; x += L) segs.push([r, x]);
    const loose = low ? 4 : 9;
    const wm = new THREE.InstancedMesh(wireGeo, new THREE.MeshStandardMaterial({ color: 0x5a5d5e, metalness: .7, roughness: .45 }), segs.length + loose);
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, 1.3, .1), woodMat, segs.length);
    const X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    segs.forEach(([r, x], i) => {
      const xb = x + L, za = zOf(x, r), zb = zOf(xb, r);
      const a = new THREE.Vector3(x, heightAt(x, za) + .6, za), b = new THREE.Vector3(xb, heightAt(xb, zb) + .6, zb);
      v.subVectors(b, a); const len = v.length();
      q.setFromUnitVectors(X, v.normalize());
      dm.position.copy(a); dm.quaternion.copy(q); dm.scale.set(len / L, 1, 1); dm.updateMatrix(); wm.setMatrixAt(i, dm.matrix);
      dm.quaternion.identity(); dm.scale.set(1, 1, 1);
      dm.position.set(x, a.y - .1, za); dm.updateMatrix(); posts.setMatrixAt(i, dm.matrix);
    });
    for (let k = 0; k < loose; k++) {
      const x = R.range(FRONT.x0 + 40, FRONT.x1 - 40), z = R.range(76, 100);
      dm.position.set(x, heightAt(x, z) + .45, z);
      dm.rotation.set(R.range(-.1, .1), R.range(0, 6.28), R.range(-.15, .15)); dm.scale.set(R.range(.4, .8), .8, .8); dm.updateMatrix();
      wm.setMatrixAt(segs.length + k, dm.matrix);
    }
    dm.rotation.set(0, 0, 0); dm.quaternion.identity();
    wm.frustumCulled = posts.frustumCulled = false;
    mk(wm, null, 'barbed_wire', THERMAL.ROCK, false);
    mk(posts, null, 'wire_posts', THERMAL.ROCK, false);
  }

  // ---------- đường mòn ----------
  {
    const paths = [];
    const mainZ = (x) => 182 + 3 * Math.sin(x / 55);
    const main = []; for (let x = -700; x <= -120; x += 30) main.push([x, mainZ(x)]);
    paths.push(main);
    const spur = (x, z, x2) => paths.push([[x, z], [(x + x2) / 2 + R.range(-6, 6), (z + mainZ(x2)) / 2], [x2, mainZ(x2)]]);
    for (const [x, z] of bunkers) spur(x + 1.2, z + 3, x + R.range(-25, 25));
    for (const [x, z] of mortars) spur(x, z + 3, x + R.range(-25, 25));
    for (const x of [-660, -540, -430, -310, -180]) paths.push([[x, 97], [x + 8, 128], [x - 4, 160]]);
    for (const x of [-620, -300]) paths.push([[x, 96], [x + 6, 85], [x + 2, 76]]);
    for (let i = 0; i < bunkers.length - 1; i++) paths.push([[bunkers[i][0] + 3, bunkers[i][1]], [(bunkers[i][0] + bunkers[i + 1][0]) / 2, (bunkers[i][1] + bunkers[i + 1][1]) / 2 - 8], [bunkers[i + 1][0] - 3, bunkers[i + 1][1]]]);
    mortars.forEach(([x, z], i) => paths.push([[x + 2.4, z], [x + 20, z - 8 + i * 4], [bunkers[Math.min(i + 1, 3)][0], bunkers[Math.min(i + 1, 3)][1] + 2]]));
    const v = [], ix = [];
    for (const pth of paths) {
      const fr = frames(pth, 3);
      // meander nhẹ
      fr.forEach((f, i) => { const w = Math.sin(i * .6 + f.x * .05) * .5; f.x += f.nx * w; f.z += f.nz * w; });
      addStrip(fr, [[-.8, 0], [.8, 0]], 1, .17, heightAt, v, ix);
    }
    const m = mk(geoFrom(v, ix), trailMat, 'trails', G, false, true);
    m.frustumCulled = false;
  }

  // ---------- hố bom ----------
  const craters = [];
  {
    const nC = low ? 10 : 18;
    const scorch = new THREE.MeshLambertMaterial(poly({ color: 0x3a3128, polygonOffsetFactor: -3 }));
    const pit = new THREE.MeshLambertMaterial(poly({ color: 0x15110d, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x5d4b36, roughness: 1 });
    const disc = (cx, cz, r, mat, y, name) => {
      const g = new THREE.RingGeometry(0, r, 14, 2); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = cx + p.getX(i), z = cz + p.getZ(i); p.setXYZ(i, x, heightAt(x, z) + y, z); }
      g.computeVertexNormals();
      const m = mk(g, mat, name, G, false, true); m.frustumCulled = false;
    };
    for (let i = 0; i < nC; i++) {
      const x = R.range(FRONT.x0 + 20, FRONT.x1 - 20), z = i < 5 ? R.range(76, 92) : R.range(70, 185);
      const r = R.range(1.6, 3.6);
      craters.push([x, z, r]);
      disc(x, z, r * 1.9, scorch, .1, 'crater_scorch');
      disc(x, z, r, pit, .14, 'crater');
      const rim = mk(new THREE.TorusGeometry(r * 1.05, .28, 4, 14), rimMat, 'crater_rim', G, true, true);
      rim.rotation.x = Math.PI / 2; rim.scale.z = .6;
      rim.position.set(x, heightAt(x, z) + .08, z);
    }
  }

  // ---------- thống kê ----------
  let tris = 0;
  group.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3;
    tris += t * (o.isInstancedMesh ? o.count : 1);
  });

  return {
    group, tris,
    layout: {
      bounds: FRONT,
      trenches: trenchDefs.map((t) => t.z0),
      bunkers, mortars, wireZ: [70, 74], craters: craters.length, sandbags: bags.length,
    },
  };
}
