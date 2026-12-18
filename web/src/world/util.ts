import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Face } from './layout';

// Collects static pieces and merges them into one mesh per material.
export class Batch {
  private groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m);
    if (!this.groups.has(mat)) this.groups.set(mat, []);
    this.groups.get(mat)!.push(g);
  }
  build(parent: THREE.Object3D) {
    for (const [mat, list] of this.groups) {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
    }
    this.groups.clear();
  }
}

export const tmpM = new THREE.Matrix4();
export const tmpQ = new THREE.Quaternion();
export const tmpS = new THREE.Vector3();
export const tmpP = new THREE.Vector3();
export const UP = new THREE.Vector3(0, 1, 0);

export function at(x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rotY = 0) {
  tmpQ.setFromAxisAngle(UP, rotY);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), tmpQ, new THREE.Vector3(sx, sy, sz));
}
export function faceMatrix(f: Face) {
  return at(f.x, 0, f.z, 1, 1, 1, f.rot);
}

// Physically based materials, lit by a soft room environment.
export function lambert(color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0, ...extra });
}

