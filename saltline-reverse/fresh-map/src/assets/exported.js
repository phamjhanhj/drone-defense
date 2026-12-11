import * as THREE from 'three';

/** Đọc asset đã export từ Saltline (assets/*.json) và dựng lại bằng three npm. */
export async function loadExportedAsset(url, label) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Không đọc được asset ${url}: ${res.status}`);
  const payload = await res.json();
  if (payload.format !== 'saltline-asset-v1') throw new Error(`Sai format asset: ${url}`);
  const root = new THREE.Group();
  root.name = label || payload.name;
  root.userData.assetType = 'exported';
  root.userData.shaderPatches = payload.note;

  const loader = new THREE.TextureLoader();
  const texCache = new Map();
  const texture = (data) => {
    if (!data?.dataUrl) return null;
    if (!texCache.has(data.dataUrl)) {
      const t = loader.load(data.dataUrl);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (data.colorSpace === 'srgb') t.colorSpace = THREE.SRGBColorSpace;
      texCache.set(data.dataUrl, t);
    }
    return texCache.get(data.dataUrl);
  };

  const buildMaterial = async (spec) => {
    if (!spec) return new THREE.MeshStandardMaterial({ color: 0x808080 });
    const params = {
      color: spec.color ?? 0xffffff,
      emissive: spec.emissive ?? 0,
      emissiveIntensity: spec.emissiveIntensity ?? 1,
      roughness: spec.roughness ?? 1,
      metalness: spec.metalness ?? 0,
      opacity: spec.opacity ?? 1,
      transparent: !!spec.transparent,
      vertexColors: !!spec.vertexColors,
      side: spec.side ?? THREE.FrontSide,
      depthWrite: spec.depthWrite ?? true,
    };
    for (const [key, data] of Object.entries(spec.maps || {})) {
      const t = texture(data);
      if (t) params[key] = t;
    }
    return new THREE.MeshStandardMaterial(params);
  };

  for (const s of payload.meshes) {
    const geo = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(s.geometry.attributes || {})) {
      const Ctor = name === 'index' ? Uint16Array : Float32Array;
      geo.setAttribute(name, new THREE.BufferAttribute(new Ctor(a.array), a.itemSize, !!a.normalized));
    }
    if (s.geometry.index) geo.setIndex(s.geometry.index);
    geo.computeBoundingSphere();

    const materials = Array.isArray(s.material)
      ? await Promise.all(s.material.map(buildMaterial))
      : await buildMaterial(s.material);
    const mesh = new THREE.Mesh(geo, materials);
    mesh.name = s.name;
    mesh.position.fromArray(s.position);
    mesh.quaternion.fromArray(s.quaternion);
    mesh.scale.fromArray(s.scale);
    mesh.castShadow = s.castShadow;
    mesh.receiveShadow = s.receiveShadow;
    root.add(mesh);
  }
  return root;
}
