// M2 Phase 2b "Sky + lighting": analyse the equirect HDRI (sun position, sky irradiance, horizon colour), build the PMREM
// environment (with the sun disc capped so the directional sun is not counted twice) and return a lighting description.
import * as THREE from 'three';

const half = THREE.DataUtils.fromHalfFloat, toHalf = THREE.DataUtils.toHalfFloat;

/**
 * hdri: DataTexture from HDRLoader (equirect, flipY = true => memory row 0 is the top row / zenith).
 * Direction <-> uv follows three's equirectUv: u = atan(z, x)/2pi + .5, v = asin(y)/pi + .5.
 */
export function analyseHdri(hdri) {
  const { data, width: W, height: H } = hdri.image;
  const isHalf = data instanceof Uint16Array;
  const rd = isHalf ? (i) => half(data[i]) : (i) => data[i];
  const dirAt = (x, y) => { // pixel centre -> unit direction (y up)
    const u = (x + .5) / W, v = 1 - (y + .5) / H, phi = (u - .5) * Math.PI * 2, el = (v - .5) * Math.PI;
    const c = Math.cos(el);
    return [c * Math.cos(phi), Math.sin(el), c * Math.sin(phi), el];
  };
  const lum = (i) => .2126 * rd(i) + .7152 * rd(i + 1) + .0722 * rd(i + 2);

  // 1) sun = luminance-weighted centroid of the brightest blob
  let best = -1, bx = 0, by = 0;
  for (let y = 0; y < H / 2; y += 2) for (let x = 0; x < W; x += 2) { // upper hemisphere only
    const l = lum((y * W + x) * 4);
    if (l > best) { best = l; bx = x; by = y; }
  }
  const pk = dirAt(bx, by);
  let sx = 0, sy = 0, sz = 0, sw = 0;
  for (let y = Math.max(0, by - 40); y < Math.min(H / 2, by + 40); y++) for (let x = bx - 80; x < bx + 80; x++) {
    const xx = (x + W) % W, l = lum((y * W + xx) * 4);
    if (l < best * .5) continue;
    const d = dirAt(xx, y);
    if (d[0] * pk[0] + d[1] * pk[1] + d[2] * pk[2] < .985) continue; // within ~10 deg of the peak
    sx += d[0] * l; sy += d[1] * l; sz += d[2] * l; sw += l;
  }
  const sun = new THREE.Vector3(sx, sy, sz).normalize();
  if (!(sw > 0) || !isFinite(sun.x)) sun.set(pk[0], pk[1], pk[2]);

  // 2) sky irradiance on a horizontal surface (excluding a 12 deg disc around the sun), mean sky luminance, horizon colour
  let E = 0, Lsum = 0, Lw = 0;
  const hz = new THREE.Color(0, 0, 0); let hzN = 0;
  const cosCut = Math.cos(12 * Math.PI / 180), cosCutH = Math.cos(30 * Math.PI / 180);
  for (let y = 0; y < H / 2; y += 2) for (let x = 0; x < W; x += 2) {
    const d = dirAt(x, y), i = (y * W + x) * 4;
    const ds = d[0] * sun.x + d[1] * sun.y + d[2] * sun.z;
    const el = d[3];
    if (el > 2.5 * Math.PI / 180 && el < 14 * Math.PI / 180 && ds < cosCutH) { hz.r += rd(i); hz.g += rd(i + 1); hz.b += rd(i + 2); hzN++; }
    if (ds > cosCut) continue;
    const l = lum(i), dw = Math.cos(el);
    E += l * d[1] * dw; Lsum += l * dw; Lw += dw;
  }
  const dOm = (Math.PI * 2 / (W / 2)) * (Math.PI / (H / 2)); // stride-2 sampling
  E *= dOm;
  hz.multiplyScalar(1 / Math.max(1, hzN));
  return { sun, sunEl: Math.asin(sun.y), skyE: E, meanL: Lsum / Math.max(1e-6, Lw), horizon: hz, peak: best };
}

/** Copy of the HDRI with every pixel capped at `capL` luminance (sun disc / hot cloud edges) -> used for IBL only. */
function cappedCopy(hdri, capL) {
  const { data, width: W, height: H } = hdri.image;
  const out = data.slice();
  const isHalf = data instanceof Uint16Array;
  const capH = isHalf ? toHalf(capL) : 0;
  const n = W * H;
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    if (isHalf) {
      if (data[i] <= capH && data[i + 1] <= capH && data[i + 2] <= capH) continue; // positive halves order like their bit patterns
      const r = half(data[i]), g = half(data[i + 1]), b = half(data[i + 2]);
      const l = .2126 * r + .7152 * g + .0722 * b, k = l > capL ? capL / l : 1;
      out[i] = toHalf(r * k); out[i + 1] = toHalf(g * k); out[i + 2] = toHalf(b * k);
    } else {
      const l = .2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2];
      if (l > capL) { const k = capL / l; out[i] *= k; out[i + 1] *= k; out[i + 2] *= k; }
    }
  }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, isHalf ? THREE.HalfFloatType : THREE.FloatType);
  t.flipY = true; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.needsUpdate = true;
  return t;
}

/**
 * Applies the HDRI to the scene. sunDir (Vector3) is overwritten in place with the world-space sun direction
 * (the HDRI is rotated about Y so its sun sits at the game's sun azimuth). Returns lighting info.
 */
export function applyHdri({ renderer, scene, hdri, sunDir, sunAzDeg, sunRatio = 3.0 }) {
  const A = analyseHdri(hdri);
  const az = THREE.MathUtils.degToRad(sunAzDeg), ce = Math.cos(A.sunEl);
  const target = new THREE.Vector3(Math.sin(az) * ce, A.sun.y, -Math.cos(az) * ce);
  const rotY = Math.atan2(A.sun.z, A.sun.x) - Math.atan2(target.z, target.x); // see Euler convention note in the analysis
  sunDir.copy(target).normalize();

  const envTex = cappedCopy(hdri, Math.max(A.meanL * 5, 1));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(envTex);
  pmrem.dispose(); envTex.dispose();

  scene.environment = envRT.texture;
  scene.environmentRotation.set(0, rotY, 0);
  scene.environmentIntensity = 1;
  scene.background = hdri;
  scene.backgroundRotation.set(0, rotY, 0);
  scene.backgroundIntensity = 1;
  scene.backgroundBlurriness = 0;

  const sunIntensity = A.skyE * sunRatio;
  return { ...A, rotY, sunDir: sunDir.clone(), sunIntensity, envRT };
}
