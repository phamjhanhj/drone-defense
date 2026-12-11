/**
 * export.js — serialize một Object3D trong runtime Saltline thành JSON thuần.
 *
 * Chạy trong page (inject qua loader/main hoặc CDP). Không cần GLTFExporter:
 * ta chỉ lấy geometry attributes + tham số vật liệu + texture canvas -> PNG dataURL.
 * Shader `onBeforeCompile` (gỉ/ướt/nháy) KHÔNG serialize được; payload đánh dấu
 * `shaderPatch: true` để project mới biết sẽ dùng material thường.
 */

function attrData(attr) {
  if (!attr) return null;
  return {
    array: Array.from(attr.array),
    itemSize: attr.itemSize,
    normalized: !!attr.normalized,
  };
}

function textureData(tex) {
  const img = tex && tex.image;
  if (!img) return null;
  try {
    // Texture của Saltline được sinh bằng canvas, nên toDataURL chạy được.
    if (typeof img.toDataURL === 'function') {
      return { dataUrl: img.toDataURL('image/png'), colorSpace: tex.colorSpace || 'srgb' };
    }
    if (img instanceof ImageBitmap || img instanceof HTMLImageElement) {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      c.getContext('2d').drawImage(img, 0, 0);
      return { dataUrl: c.toDataURL('image/png'), colorSpace: tex.colorSpace || 'srgb' };
    }
  } catch (e) {
    console.warn('[export] texture skipped', e);
  }
  return null;
}

function materialData(mat) {
  if (!mat) return null;
  const out = {
    type: mat.type,
    color: mat.color ? mat.color.getHex() : 0xffffff,
    emissive: mat.emissive ? mat.emissive.getHex() : 0,
    emissiveIntensity: mat.emissiveIntensity ?? 1,
    roughness: mat.roughness ?? 1,
    metalness: mat.metalness ?? 0,
    opacity: mat.opacity ?? 1,
    transparent: !!mat.transparent,
    vertexColors: !!mat.vertexColors,
    side: mat.side ?? 0,
    depthWrite: mat.depthWrite ?? true,
    shaderPatch: !!mat.userData?.shaderPatch || !!mat.onBeforeCompile?.toString?.().includes('replace'),
    maps: {},
  };
  for (const key of ['map', 'normalMap', 'roughnessMap', 'aoMap', 'alphaMap', 'emissiveMap']) {
    const t = textureData(mat[key]);
    if (t) out.maps[key] = t;
  }
  return out;
}

function meshData(mesh, rootInverse, Matrix4) {
  const local = new Matrix4().multiplyMatrices(rootInverse, mesh.matrixWorld);
  const p = mesh.position.clone(), q = mesh.quaternion.clone(), s = mesh.scale.clone();
  local.decompose(p, q, s);
  const g = mesh.geometry || {};
  const attributes = {};
  for (const name of Object.keys(g.attributes || {})) {
    const a = attrData(g.attributes[name]);
    if (a) attributes[name] = a;
  }
  return {
    name: mesh.name || '',
    kind: mesh.isInstancedMesh ? 'instanced' : 'mesh',
    position: p.toArray(), quaternion: q.toArray(), scale: s.toArray(),
    geometry: { attributes, index: g.index ? Array.from(g.index.array) : null },
    material: Array.isArray(mesh.material)
      ? mesh.material.map(materialData)
      : materialData(mesh.material),
    castShadow: !!mesh.castShadow, receiveShadow: !!mesh.receiveShadow,
  };
}

/** Trả về payload JSON-serialize được cho một Object3D. */
window.__exportObject = function exportObject(root, name) {
  if (!root) throw new Error('exportObject: object not found');
  root.updateWorldMatrix(true, true);
  const Matrix4 = root.matrixWorld.constructor;
  const rootInverse = root.matrixWorld.clone().invert();
  const objects = [];
  root.traverse((o) => {
    if (o.isMesh || o.isInstancedMesh) objects.push(meshData(o, rootInverse, Matrix4));
  });
  return {
    format: 'saltline-asset-v1',
    name: name || root.name || 'asset',
    exportedAt: new Date().toISOString(),
    note: 'onBeforeCompile shader patches are not serialized; base material only',
    meshes: objects,
  };
};

/** Tiện ích: liệt kê prop name có sẵn để script export chọn. */
window.__exportPropNames = () => window.__G.props.names();
