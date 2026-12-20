// Real people: skinned, rigged human models (a man and a woman) with walking and standing
// motions. They load in the background; until then the simple built people stand in.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export interface Kit {
  man: THREE.Object3D;
  woman: THREE.Object3D;
  // the motions, already fitted to each model's own skeleton
  moves: { man: { walk: THREE.AnimationClip; idle: THREE.AnimationClip }; woman: { walk: THREE.AnimationClip; idle: THREE.AnimationClip } };
}

const bare = (name: string) => name.replace(/^mixamorig:?/, '');

// The pose of every joint, as world rotations, keyed by joint name without the prefix.
function worldTurns(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const out = new Map<string, THREE.Quaternion>();
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) out.set(bare(o.name), o.getWorldQuaternion(new THREE.Quaternion()));
  });
  return out;
}

const findBone = (root: THREE.Object3D, name: string) => {
  let hit: THREE.Object3D | undefined;
  root.traverse((o) => {
    if (!hit && (o as THREE.Bone).isBone && bare(o.name) === name) hit = o;
  });
  return hit;
};
const posOf = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);

// The body's own left, in world space, flat on the floor (from the hip joints).
function leftOf(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const v = posOf(findBone(root, 'LeftUpLeg')!).sub(posOf(findBone(root, 'RightUpLeg')!));
  v.y = 0;
  return v.normalize();
}

// Lifts the arms of a model standing in an A-pose (arms down at the sides) straight out
// sideways, so it stands in the same T-pose the motions start from.
function tPose(root: THREE.Object3D) {
  const left = leftOf(root);
  const q = new THREE.Quaternion();
  const pw = new THREE.Quaternion();
  const bw = new THREE.Quaternion();
  for (const [side, sign] of [['Left', 1], ['Right', -1]] as const) {
    const want = left.clone().multiplyScalar(sign);
    for (const [a, c] of [['Arm', 'ForeArm'], ['ForeArm', 'Hand']]) {
      const A = findBone(root, side + a);
      const C = findBone(root, side + c);
      if (!A || !C) continue;
      root.updateMatrixWorld(true);
      const dir = posOf(C).sub(posOf(A)).normalize();
      q.setFromUnitVectors(dir, want);
      A.getWorldQuaternion(bw);
      A.parent!.getWorldQuaternion(pw);
      A.quaternion.copy(pw.invert().multiply(q.multiply(bw)));
    }
  }
  root.updateMatrixWorld(true);
}

// Moves a clip from one skeleton to another whose joints point other ways: each joint keeps
// how far it turns from the T-pose, measured in world space. Baked at 30 frames a second.
function retarget(src: THREE.Object3D, srcClip: THREE.AnimationClip, srcRest: THREE.AnimationClip, tgt: THREE.Object3D, tgtRest: THREE.AnimationClip | null) {
  const sm = new THREE.AnimationMixer(src);
  const pose = (clip: THREE.AnimationClip, t: number, mixer: THREE.AnimationMixer) => {
    mixer.stopAllAction();
    const a = mixer.clipAction(clip);
    a.play();
    a.time = t;
    mixer.update(0);
  };
  pose(srcRest, 0, sm);
  const srcRestW = worldTurns(src);
  const srcLeft = leftOf(src);
  const tm = new THREE.AnimationMixer(tgt);
  if (tgtRest) pose(tgtRest, 0, tm);
  tm.stopAllAction();
  const bones: THREE.Bone[] = [];
  tgt.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone);
  });
  const restLocal = bones.map((b) => b.quaternion.clone());
  tPose(tgt);
  const tgtRestW = worldTurns(tgt);
  // the two models may face different ways: turn the source's motions into the target's frame
  const tgtLeft = leftOf(tgt);
  const R = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(tgtLeft.x, tgtLeft.z) - Math.atan2(srcLeft.x, srcLeft.z));
  const Ri = R.clone().invert();
  const n = Math.max(2, Math.round(srcClip.duration * 30) + 1);
  const times = new Float32Array(n);
  const vals = bones.map(() => new Float32Array(n * 4));
  const world = new Map<THREE.Object3D, THREE.Quaternion>();
  const pw = new THREE.Quaternion();
  for (let f = 0; f < n; f++) {
    const t = (f / (n - 1)) * srcClip.duration;
    times[f] = t;
    pose(srcClip, t, sm);
    const now = worldTurns(src);
    world.clear();
    bones.forEach((b, i) => {
      const key = bare(b.name);
      const sNow = now.get(key);
      const sRest = srcRestW.get(key);
      const tRest = tgtRestW.get(key)!;
      // the parent's world turn in this frame (a joint above, or the fixed model frame)
      const parent = b.parent!;
      if (world.has(parent)) pw.copy(world.get(parent)!);
      else parent.getWorldQuaternion(pw);
      let w: THREE.Quaternion;
      if (sNow && sRest) w = R.clone().multiply(sNow).multiply(sRest.clone().invert()).multiply(Ri).multiply(tRest);
      else w = pw.clone().multiply(restLocal[i]);
      world.set(b, w);
      const local = pw.clone().invert().multiply(w);
      local.toArray(vals[i], f * 4);
    });
  }
  return new THREE.AnimationClip(srcClip.name, srcClip.duration, bones.map((b, i) => new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, vals[i])));
}

let kit: Promise<Kit | null> | null = null;

// Loads once; resolves to null when the models cannot be had (the built people then stay).
export function loadKit(): Promise<Kit | null> {
  if (!kit) {
    kit = (async () => {
      const l = new GLTFLoader();
      const [man, woman, moves] = await Promise.all([
        l.loadAsync('/models/man.glb'),
        l.loadAsync('/models/woman.glb'),
        l.loadAsync('/models/moves.glb'),
      ]);
      // only the joint turns: the body's place on the floor is ours to move
      const clip = (anims: THREE.AnimationClip[], name: string) => {
        const c = anims.find((a) => a.name === name);
        return c ? new THREE.AnimationClip(name, c.duration, c.tracks.filter((t) => t.name.endsWith('.quaternion'))) : null;
      };
      const src = moves.scene;
      const srcRest = clip(moves.animations, 'TPose')!;
      const fitTo = (model: THREE.Object3D, rest: THREE.AnimationClip | null) => {
        const copy = SkeletonUtils.clone(model);
        return {
          walk: retarget(src, clip(moves.animations, 'Walk')!, srcRest, copy, rest),
          idle: retarget(src, clip(moves.animations, 'Idle')!, srcRest, copy, rest),
        };
      };
      return {
        man: man.scene,
        woman: woman.scene,
        moves: { man: fitTo(man.scene, clip(man.animations, 'TPose')), woman: fitTo(woman.scene, clip(woman.animations, 'TPose')) },
      };
    })().catch((e) => {
      console.warn('people models', e);
      return null;
    });
  }
  return kit;
}

export interface Dress {
  kind: 'man' | 'woman';
  height: number; // metres
  top?: string; // tints for the man's clothes
  bottom?: string;
  shoes?: string;
  beard?: boolean;
  hat?: boolean;
  // staff stand still and upright (no idle sway of the legs); shoppers walk
  stand?: boolean;
  // a cap ('cap', with a peak) or a knitted hat ('knit') in this colour, on the head bone
  cap?: { kind: 'cap' | 'knit'; color: string };
}

export interface RealPerson {
  root: THREE.Object3D;
  hand: THREE.Object3D | null; // the left hand, to hang a basket on
  // walking (speed in m/s) or standing
  move(speed: number): void;
  update(dt: number): void;
}

const tintCache = new Map<string, THREE.Material>();
function tinted(m: THREE.Material, color: string) {
  const key = `${m.uuid}:${color}`;
  if (!tintCache.has(key)) {
    const c = (m as THREE.MeshStandardMaterial).clone();
    c.color.set(color);
    tintCache.set(key, c);
  }
  return tintCache.get(key)!;
}

export function realPerson(k: Kit, d: Dress, phase = 0): RealPerson {
  const model = SkeletonUtils.clone(d.kind === 'man' ? k.man : k.woman);
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    const mat = m.material as THREE.Material;
    const n = mat.name;
    if (d.top && n.includes('Outfit_Top')) m.material = tinted(mat, d.top);
    if (d.bottom && n.includes('Outfit_Bottom')) m.material = tinted(mat, d.bottom);
    if (d.shoes && n.includes('Footwear')) m.material = tinted(mat, d.shoes);
    if (d.beard === false && n.includes('Beard')) m.visible = false;
    if (d.hat === false && n.includes('Headwear')) m.visible = false;
  });
  // stand it on the floor at the wanted height
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const s = d.height / Math.max(0.01, box.max.y - box.min.y);
  const root = new THREE.Group();
  model.scale.multiplyScalar(s);
  model.position.y = -box.min.y * s;
  root.add(model);
  root.updateMatrixWorld(true);
  const bone = (re: RegExp) => {
    let b: THREE.Object3D | null = null;
    model.traverse((o) => {
      if (!b && re.test(o.name)) b = o;
    });
    return b as THREE.Object3D | null;
  };
  // standing staff: the bind pose with the arms brought in close to the body
  if (d.stand) {
    for (const side of ['Left', 'Right']) {
      const arm = bone(new RegExp(`${side}Arm$`));
      const fore = bone(new RegExp(`${side}ForeArm$`));
      if (!arm || !fore || !arm.parent) continue;
      const a = new THREE.Vector3().setFromMatrixPosition(arm.matrixWorld);
      const f = new THREE.Vector3().setFromMatrixPosition(fore.matrixWorld);
      const v = f.sub(a).normalize();
      const down = new THREE.Vector3(0, -1, 0);
      const ang = v.angleTo(down);
      if (ang < 0.05) continue;
      const axis = new THREE.Vector3().crossVectors(v, down).normalize();
      const turn = new THREE.Quaternion().setFromAxisAngle(axis, ang - 0.12);
      const pw = new THREE.Quaternion();
      arm.parent.getWorldQuaternion(pw);
      const aw = new THREE.Quaternion();
      arm.getWorldQuaternion(aw);
      arm.quaternion.copy(pw.clone().invert().multiply(turn.multiply(aw)));
      arm.updateMatrixWorld(true);
    }
  }
  if (d.cap) {
    const head = bone(/Head$/);
    if (head) {
      const hp = new THREE.Vector3().setFromMatrixPosition(head.matrixWorld);
      // the top of the head itself (the hidden hat would make the whole model taller)
      let top = d.height;
      model.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && /Head$|Hair/.test(m.name) && m.visible) {
          const bb = new THREE.Box3().setFromObject(m);
          if (/Head$/.test(m.name)) top = bb.max.y;
          else top = Math.max(top === d.height ? 0 : top, bb.max.y);
        }
      });
      const mat = new THREE.MeshStandardMaterial({ color: d.cap.color, roughness: d.cap.kind === 'knit' ? 0.95 : 0.6 });
      const parts: THREE.BufferGeometry[] = [];
      const r = 0.103;
      const dome = new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      if (d.cap.kind === 'cap') {
        dome.scale(1, 0.72, 1.06);
        parts.push(dome, new THREE.CylinderGeometry(r * 0.95, r * 1.0, 0.012, 20, 1, false, -Math.PI / 2 - 0.9, 1.8).scale(1.05, 1, 1.9).translate(0, 0.004, 0.012));
      } else {
        dome.scale(1.02, 1.05, 1.05);
        parts.push(dome, new THREE.CylinderGeometry(r * 1.04, r * 1.06, 0.045, 20, 1, true).translate(0, 0.012, 0));
      }
      const g = mergeGeometries(parts.map((x) => (x.index ? x.toNonIndexed() : x)), false)!;
      const cap = new THREE.Mesh(g, mat);
      cap.castShadow = true;
      // dome centre: over the head joint, a little forward, its rim just above the ears
      const cw = new THREE.Matrix4().makeTranslation(hp.x, top - r * (d.cap.kind === 'cap' ? 0.62 : 0.78) - 0.006, hp.z + 0.018);
      const local = new THREE.Matrix4().copy(head.matrixWorld).invert().multiply(cw);
      local.decompose(cap.position, cap.quaternion, cap.scale);
      head.add(cap);
    }
  }
  let breath: THREE.Object3D | null = d.stand ? bone(/Spine2?$/) : null;
  const breathQ = breath ? breath.quaternion.clone() : null;
  let clock = phase * 10;

  const mixer = new THREE.AnimationMixer(model);
  const mv = k.moves[d.kind];
  const walk = mixer.clipAction(mv.walk);
  const idle = mixer.clipAction(mv.idle);
  if (!d.stand) {
    walk.play();
    idle.play();
  }
  walk.time = phase * walk.getClip().duration;
  idle.time = phase * idle.getClip().duration;
  let w = 0; // weight of the walk
  let want = 0;
  let speed = 0;
  let hand: THREE.Object3D | null = null;
  model.traverse((o) => {
    if (/LeftHand$/.test(o.name)) hand = o;
  });
  return {
    root,
    hand,
    move(sp) {
      speed = sp;
      want = sp > 0.05 ? 1 : 0;
    },
    update(dt) {
      if (d.stand) {
        // a slow breath and a small turn of the shoulders
        clock += dt;
        if (breath && breathQ) breath.quaternion.copy(breathQ).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(clock * 1.3) * 0.012, Math.sin(clock * 0.31) * 0.05, 0)));
        return;
      }
      w += (want - w) * Math.min(1, dt * 6);
      walk.setEffectiveWeight(w);
      idle.setEffectiveWeight(1 - w);
      // the walk clip covers about 1.3 m/s; faster walkers step faster
      walk.setEffectiveTimeScale(Math.max(0.6, speed / 1.3));
      mixer.update(dt);
    },
  };
}
