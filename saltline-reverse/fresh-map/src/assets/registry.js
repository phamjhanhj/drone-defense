import * as THREE from 'three';
import { createTank, createDrone, createGrass } from './procedural.js';
import { loadExportedAsset } from './exported.js';

/** Thêm asset mới: thêm 1 hàm trong procedural.js rồi khai báo ở đây. */
export const factories = {
  tank: createTank,
  drone: createDrone,
  grass: createGrass,
};

/** Asset lấy từ Saltline qua tools/export-assets.mjs — dùng khi cần đồ có sẵn. */
export const exported = {
  barrel: '../assets/barrel.json',
  crate_wood: '../assets/crate_wood.json',
  pallet_stack: '../assets/pallet_stack.json',
  forklift: '../assets/forklift.json',
  jersey_barrier: '../assets/jersey_barrier.json',
  traffic_cone: '../assets/traffic_cone.json',
  ibc_tote: '../assets/ibc_tote.json',
  light_mast: '../assets/light_mast.json',
  crane: '../assets/crane.json',
};

export async function createAsset(name, opts = {}) {
  if (factories[name]) return factories[name](THREE, opts);
  if (exported[name]) return loadExportedAsset(exported[name], name);
  throw new Error(`Asset "${name}" is not registered. Available: ${Object.keys(factories).join(', ')} | ${Object.keys(exported).join(', ')}`);
}

export const listAssets = () => ({ procedural: Object.keys(factories), exported: Object.keys(exported) });
