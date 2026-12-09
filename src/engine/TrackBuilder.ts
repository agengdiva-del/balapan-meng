import * as THREE from 'three';
import { TrackDefinition, WeatherType } from '../types/game';
import {
  createAsphaltTexture,
  createBuildingFacadeTexture,
  createCurbTexture,
  createGantryBannerTexture,
  createSandTexture,
  createStartGridTexture,
} from './ProceduralTextures';
import { addArjawinangunLandmarks } from './ArjawinangunLandmarks';

export interface TrackSample {
  u: number;
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  lateralOffset: number;
  distanceSq: number;
}

export interface BuiltTrack {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  roadMaterial: THREE.MeshStandardMaterial;
  samples: Array<{ u: number; point: THREE.Vector3; tangent: THREE.Vector3; right: THREE.Vector3 }>;
  totalLength: number;
  roadWidth: number;
  minimapPoints: Array<{ x: number; z: number }>;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  sampleClosest: (pos: THREE.Vector3, hintIndex?: number) => { sample: TrackSample; index: number };
  sampleAtU: (u: number, outPos: THREE.Vector3, outTan: THREE.Vector3, outRight: THREE.Vector3) => void;
  groundHeightAt: (x: number, z: number, hintIndex?: number) => number;
  dispose: () => void;
}

export function build3DTrack(
  track: TrackDefinition,
  weather: WeatherType,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): BuiltTrack {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const vecPoints = track.controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(vecPoints, true, 'catmullrom', 0.5);
  const totalLength = curve.getLength();

  const SEGMENTS = 840;
  const roadWidth = track.roadWidth;
  const halfW = roadWidth * 0.5;

  const samples: Array<{ u: number; point: THREE.Vector3; tangent: THREE.Vector3; right: THREE.Vector3 }> = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

  for (let i = 0; i < SEGMENTS; i++) {
    const u = i / SEGMENTS;
    const point = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
    samples.push({ u, point, tangent, right });
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.z < minZ) minZ = point.z;
    if (point.z > maxZ) maxZ = point.z;
  }

  // Normalized minimap points (0..1)
  const pad = 45;
  const spanX = maxX - minX + pad * 2;
  const spanZ = maxZ - minZ + pad * 2;
  const minimapPoints = samples
    .filter((_, idx) => idx % 4 === 0)
    .map((s) => ({
      x: (s.point.x - minX + pad) / spanX,
      z: (s.point.z - minZ + pad) / spanZ,
    }));

  // 1. Road Surface Ribbon + Raised Curbs + Armco Guardrails
  const roadPositions: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  const leftCurbPos: number[] = [];
  const rightCurbPos: number[] = [];
  const curbUvs: number[] = [];
  const curbIndices: number[] = [];

  const leftSandPos: number[] = [];
  const rightSandPos: number[] = [];
  const leftWallPos: number[] = [];
  const rightWallPos: number[] = [];
  const leftSkirtPos: number[] = [];
  const rightSkirtPos: number[] = [];
  const wallIndices: number[] = [];

  for (let i = 0; i <= SEGMENTS; i++) {
    const s = samples[i % SEGMENTS];
    const vCoord = i / SEGMENTS;
    const yRoad = s.point.y + 0.04;

    // Road left & right vertices
    const lx = s.point.x - s.right.x * halfW;
    const lz = s.point.z - s.right.z * halfW;
    const rx = s.point.x + s.right.x * halfW;
    const rz = s.point.z + s.right.z * halfW;

    roadPositions.push(lx, yRoad, lz, rx, yRoad, rz);
    roadUvs.push(0, vCoord, 1, vCoord);

    // Curbs (1.4m wide outside road)
    const curbW = 1.4;
    const lcx0 = lx - s.right.x * curbW;
    const lcz0 = lz - s.right.z * curbW;
    leftCurbPos.push(lcx0, yRoad + 0.04, lcz0, lx, yRoad + 0.02, lz);

    const rcx1 = rx + s.right.x * curbW;
    const rcz1 = rz + s.right.z * curbW;
    rightCurbPos.push(rx, yRoad + 0.02, rz, rcx1, yRoad + 0.04, rcz1);
    curbUvs.push(0, vCoord, 1, vCoord);

    // Sandy runoff shoulder outside curbs (from halfW + 1.4m to halfW + 6.5m)
    const wallOff = halfW + 6.5;
    const lwx = s.point.x - s.right.x * wallOff;
    const lwz = s.point.z - s.right.z * wallOff;
    const rwx = s.point.x + s.right.x * wallOff;
    const rwz = s.point.z + s.right.z * wallOff;

    leftSandPos.push(lwx, yRoad + 0.01, lwz, lcx0, yRoad + 0.02, lcz0);
    rightSandPos.push(rcx1, yRoad + 0.02, rcz1, rwx, yRoad + 0.01, rwz);

    // Guardrail barriers (outer edge of sandy shoulder +6.5m) & solid embankment skirt beneath hills
    leftWallPos.push(lwx, yRoad - 0.2, lwz, lwx, yRoad + 1.05, lwz);
    rightWallPos.push(rwx, yRoad - 0.2, rwz, rwx, yRoad + 1.05, rwz);

    const lsx = lwx;
    const lsz = lwz;
    const rsx = rwx;
    const rsz = rwz;
    leftSkirtPos.push(lsx, -1.5, lsz, lsx, yRoad + 0.01, lsz);
    rightSkirtPos.push(rsx, yRoad + 0.01, rsz, rsx, -1.5, rsz);

    if (i < SEGMENTS) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      roadIndices.push(a, b, c, b, d, c);
      curbIndices.push(a, b, c, b, d, c);
      wallIndices.push(a, b, c, b, d, c);
    }
  }

  const isWet = weather === 'rain' || weather === 'storm';
  const isNightRoad = track.environment === 'city-night' || track.environment === 'highway-night';
  const asphaltTex = createAsphaltTexture(maxAnisotropy, isWet);
  const curbTex = createCurbTexture(maxAnisotropy);
  const sandTex = createSandTexture(maxAnisotropy, isNightRoad);
  disposables.push(asphaltTex.map, asphaltTex.roughnessMap, asphaltTex.bumpMap, curbTex, sandTex);

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();

  const roadMaterial = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    roughnessMap: asphaltTex.roughnessMap,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.032,
    roughness: isWet ? 0.28 : 0.86,
    metalness: 0.08,
    envMapIntensity: isWet ? 1.05 : 0.48,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMaterial);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);
  disposables.push(roadGeo, roadMaterial);

  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.72, metalness: 0.05 });
  disposables.push(curbMat);
  for (const cPos of [leftCurbPos, rightCurbPos]) {
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    cGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
    cGeo.setIndex(curbIndices);
    cGeo.computeVertexNormals();
    const cMesh = new THREE.Mesh(cGeo, curbMat);
    cMesh.receiveShadow = true;
    group.add(cMesh);
    disposables.push(cGeo);
  }

  const sandMat = new THREE.MeshStandardMaterial({
    map: sandTex,
    roughness: 0.94,
    metalness: 0.02,
  });
  disposables.push(sandMat);
  for (const saPos of [leftSandPos, rightSandPos]) {
    const saGeo = new THREE.BufferGeometry();
    saGeo.setAttribute('position', new THREE.Float32BufferAttribute(saPos, 3));
    saGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
    saGeo.setIndex(curbIndices);
    saGeo.computeVertexNormals();
    const saMesh = new THREE.Mesh(saGeo, sandMat);
    saMesh.receiveShadow = true;
    group.add(saMesh);
    disposables.push(saGeo);
  }

  const wallMat = new THREE.MeshStandardMaterial({
    color: isNightRoad ? 0x334155 : 0x7a8b99,
    roughness: 0.58,
    metalness: 0.32,
    side: THREE.DoubleSide,
  });
  disposables.push(wallMat);
  for (const wPos of [leftWallPos, rightWallPos]) {
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
    wGeo.setIndex(wallIndices);
    wGeo.computeVertexNormals();
    const wMesh = new THREE.Mesh(wGeo, wallMat);
    wMesh.castShadow = !isSoftwareGl;
    wMesh.receiveShadow = true;
    group.add(wMesh);
    disposables.push(wGeo);
  }

  const embankmentMat = new THREE.MeshStandardMaterial({
    color: isNightRoad ? 0x4b4032 : 0xb59663,
    roughness: 0.94,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  disposables.push(embankmentMat);
  for (const sPos of [leftSkirtPos, rightSkirtPos]) {
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    sGeo.setIndex(wallIndices);
    sGeo.computeVertexNormals();
    const sMesh = new THREE.Mesh(sGeo, embankmentMat);
    sMesh.receiveShadow = true;
    group.add(sMesh);
    disposables.push(sGeo);
  }

  // 2. Start/Finish Line & Pit Lane Apron + Overhead Gantry
  const startS = samples[0];
  const gridTex = createStartGridTexture(maxAnisotropy);
  const startGeo = new THREE.PlaneGeometry(roadWidth, 6);
  const startMat = new THREE.MeshStandardMaterial({
    map: gridTex,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const startMesh = new THREE.Mesh(startGeo, startMat);
  startMesh.position.copy(startS.point).add(new THREE.Vector3(0, 0.08, 0));
  startMesh.rotation.x = -Math.PI / 2;
  startMesh.rotation.z = Math.atan2(startS.tangent.x, startS.tangent.z);
  group.add(startMesh);
  disposables.push(gridTex, startGeo, startMat);

  // Overhead Start Gantry with Arjawinangun Racing Pro Banner
  const gantryGroup = new THREE.Group();
  const pillarGeo = new THREE.BoxGeometry(0.95, 8.8, 0.95);
  const gantryMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 });
  const bannerGeo = new THREE.BoxGeometry(roadWidth + 4, 2.6, 1.0);
  const bannerTex = createGantryBannerTexture(maxAnisotropy, track.name);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    emissiveMap: bannerTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.75,
    roughness: 0.35,
  });
  const pLeft = new THREE.Mesh(pillarGeo, gantryMat);
  pLeft.position.set(-halfW - 1.5, 4.4, 0);
  const pRight = new THREE.Mesh(pillarGeo, gantryMat);
  pRight.position.set(halfW + 1.5, 4.4, 0);
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 8.4, 0);
  gantryGroup.add(pLeft, pRight, banner);
  gantryGroup.position.copy(startS.point);
  gantryGroup.rotation.y = Math.atan2(startS.tangent.x, startS.tangent.z);
  group.add(gantryGroup);
  disposables.push(pillarGeo, gantryMat, bannerGeo, bannerTex, bannerMat);

  // Pit Lane Strip (between u = 0.93 and u = 0.03 on right shoulder)
  const pitApronGeo = new THREE.BoxGeometry(6.5, 0.06, 55);
  const pitApronMat = new THREE.MeshStandardMaterial({ color: 0x262e3d, roughness: 0.75 });
  const pitApron = new THREE.Mesh(pitApronGeo, pitApronMat);
  pitApron.position
    .copy(startS.point)
    .addScaledVector(startS.right, halfW + 4.8)
    .add(new THREE.Vector3(0, 0.03, 0));
  pitApron.rotation.y = Math.atan2(startS.tangent.x, startS.tangent.z);
  group.add(pitApron);
  disposables.push(pitApronGeo, pitApronMat);

  // 3. Extended Sandy Terrain Ground Plane (prevents floating island look)
  const groundColor =
    track.environment === 'city-night' || track.environment === 'highway-night'
      ? 0x3d362b
      : track.environment === 'desert'
        ? 0xc99c62
        : 0xcab07e;

  const groundGeo = new THREE.PlaneGeometry(2400, 2400, 48, 48);
  groundGeo.rotateX(-Math.PI / 2);
  // Subtle organic terrain relief outside the track corridor
  const gPos = groundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < gPos.count; i++) {
    const gx = gPos.getX(i);
    const gz = gPos.getZ(i);
    const distFromCenter = Math.hypot(gx, gz);
    const hill = distFromCenter > 320 ? Math.sin(gx * 0.015) * Math.cos(gz * 0.015) * 16 + (distFromCenter - 320) * 0.04 : -0.45;
    gPos.setY(i, hill);
  }
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({
    color: groundColor,
    roughness: 0.92,
    metalness: 0.02,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);
  disposables.push(groundGeo, groundMat);

  // Ocean water plane for Bali Coast
  if (track.environment === 'coast') {
    const seaGeo = new THREE.PlaneGeometry(2400, 2400);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.14,
      metalness: 0.15,
      clearcoat: 1.0,
      envMapIntensity: 1.4,
    });
    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.position.set(420, -1.2, 0);
    group.add(sea);
    disposables.push(seaGeo, seaMat);
  }

  // 4. Authentic Arjawinangun Landmarks + Trackside Scenery
  const isNightEnv = track.environment === 'city-night' || track.environment === 'highway-night';
  const placedLandmarks = addArjawinangunLandmarks(
    group,
    samples,
    roadWidth,
    isNightEnv,
    maxAnisotropy,
    disposables,
  );
  const nearLandmark = (x: number, z: number, radius: number) => {
    const rSq = radius * radius;
    for (const lm of placedLandmarks) {
      const dx = x - lm.x;
      const dz = z - lm.z;
      if (dx * dx + dz * dz < rSq) return true;
    }
    return false;
  };

  if (isNightEnv || track.environment === 'circuit' || track.environment === 'coast') {
    const towerPlacements: EcoTowerPlacement[] = [];
    const towerStep = isNightEnv ? 12 : 20;
    const towerCount = Math.floor(SEGMENTS / towerStep);
    for (let i = 0; i < towerCount; i++) {
      const s = samples[(i * towerStep) % SEGMENTS];
      const side = i % 2 === 0 ? 1 : -1;
      const offset = (isNightEnv ? halfW + 24 : halfW + 30) + (i % 4) * 16;
      const tx = s.point.x + s.right.x * side * offset;
      const tz = s.point.z + s.right.z * side * offset;
      if (nearLandmark(tx, tz, 42)) continue;
      const h = (isNightEnv ? 36 : 32) + ((i * 29) % 58);
      const w = 13 + ((i * 11) % 10);
      towerPlacements.push({
        x: tx,
        y: s.point.y - 1.5,
        z: tz,
        h,
        w,
        rot: Math.atan2(s.tangent.x, s.tangent.z) + (i % 3) * 0.65,
        clusterId: side,
      });
    }
    addBiophilicEcoTowers(group, towerPlacements, isNightEnv, maxAnisotropy, disposables);
  }

  if (isNightEnv) {
    // Street lamp poles with glowing heads
    const dummy = new THREE.Object3D();
    const poleGeo = new THREE.CylinderGeometry(0.15, 0.2, 7.5, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
    const lampGeo = new THREE.BoxGeometry(0.9, 0.22, 0.4);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const lampCount = 80;
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, lampCount);
    for (let i = 0; i < lampCount; i++) {
      const s = samples[(i * 10) % SEGMENTS];
      const side = i % 2 === 0 ? 1 : -1;
      const px = s.point.x + s.right.x * side * (halfW + 3.6);
      const pz = s.point.z + s.right.z * side * (halfW + 3.6);
      dummy.position.set(px, s.point.y + 3.75, pz);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px - s.right.x * side * 0.8, s.point.y + 7.4, pz - s.right.z * side * 0.8);
      dummy.updateMatrix();
      lamps.setMatrixAt(i, dummy.matrix);
    }
    poles.instanceMatrix.needsUpdate = true;
    lamps.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    lamps.computeBoundingSphere();
    group.add(poles, lamps);
    disposables.push(poleGeo, poleMat, lampGeo, lampMat);
  } else if (track.environment === 'desert') {
    const rockGeo = new THREE.DodecahedronGeometry(1, 1);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x9a4e2a, roughness: 0.92, metalness: 0.04 });
    const count = 110;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const s = samples[(i * 7 + 2) % SEGMENTS];
      const side = i % 2 === 0 ? 1 : -1;
      const dist = halfW + 16 + ((i * 23) % 55);
      const rx = s.point.x + s.right.x * side * dist;
      const rz = s.point.z + s.right.z * side * dist;
      const sc = nearLandmark(rx, rz, 18) ? 0.001 : 4 + ((i * 17) % 14);
      dummy.position.set(rx, s.point.y + sc * 0.35 - 1, rz);
      dummy.scale.set(sc * 1.4, sc * 0.9, sc);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
    rocks.computeBoundingSphere();
    group.add(rocks);
    disposables.push(rockGeo, rockMat);
  } else {
    // Lush Trees & Organic Biophilic Pavilions
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 4.2, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 });
    const crownGeo =
      track.environment === 'coast'
        ? new THREE.ConeGeometry(2.4, 1.4, 7)
        : new THREE.IcosahedronGeometry(2.4, 1);
    const crownMat = new THREE.MeshStandardMaterial({
      color: track.environment === 'coast' ? 0x15803d : 0x3f7d20,
      roughness: 0.85,
    });
    const treeCount = 140;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    for (let i = 0; i < treeCount; i++) {
      const s = samples[(i * 6 + 1) % SEGMENTS];
      const side = i % 2 === 0 ? 1 : -1;
      const dist = halfW + 15 + ((i * 19) % 42);
      const tx = s.point.x + s.right.x * side * dist;
      const tz = s.point.z + s.right.z * side * dist;
      const sc = nearLandmark(tx, tz, 16) ? 0.001 : 0.85 + ((i * 11) % 5) * 0.1;

      dummy.position.set(tx, s.point.y + 2.0 * sc, tz);
      dummy.scale.set(sc, sc, sc);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, s.point.y + (track.environment === 'coast' ? 4.4 : 4.8) * sc, tz);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);

      tint.setHSL(0.26 + (i % 5) * 0.02, 0.62, 0.28 + (i % 4) * 0.04);
      crowns.setColorAt(i, tint);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    group.add(trunks, crowns);
    disposables.push(trunkGeo, trunkMat, crownGeo, crownMat);
  }

  // Reusable scratch objects for zero-GC sample queries
  const _delta = new THREE.Vector3();

  const sampleClosest = (pos: THREE.Vector3, hintIndex?: number): { sample: TrackSample; index: number } => {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < SEGMENTS) {
      // Search local window ±30 segments first
      for (let offset = -30; offset <= 30; offset++) {
        const idx = (hintIndex + offset + SEGMENTS) % SEGMENTS;
        const p = samples[idx].point;
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      // Fallback full search if far away
      if (bestDistSq > 1600) {
        for (let i = 0; i < SEGMENTS; i++) {
          const p = samples[i].point;
          const dx = pos.x - p.x;
          const dz = pos.z - p.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }
      }
    } else {
      for (let i = 0; i < SEGMENTS; i++) {
        const p = samples[i].point;
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    const s = samples[bestIdx];
    _delta.subVectors(pos, s.point);
    const lateralOffset = _delta.dot(s.right);

    return {
      index: bestIdx,
      sample: {
        u: s.u,
        point: s.point,
        tangent: s.tangent,
        right: s.right,
        lateralOffset,
        distanceSq: bestDistSq,
      },
    };
  };

  const sampleAtU = (u: number, outPos: THREE.Vector3, outTan: THREE.Vector3, outRight: THREE.Vector3) => {
    const wrapped = ((u % 1) + 1) % 1;
    const fIdx = wrapped * SEGMENTS;
    const i0 = Math.floor(fIdx) % SEGMENTS;
    const i1 = (i0 + 1) % SEGMENTS;
    const alpha = fIdx - Math.floor(fIdx);
    outPos.lerpVectors(samples[i0].point, samples[i1].point, alpha);
    outTan.lerpVectors(samples[i0].tangent, samples[i1].tangent, alpha).normalize();
    outRight.crossVectors(outTan, new THREE.Vector3(0, 1, 0)).normalize();
  };

  const _tmpPos = new THREE.Vector3();
  const groundHeightAt = (x: number, z: number, hintIndex?: number): number => {
    _tmpPos.set(x, 0, z);
    const { sample } = sampleClosest(_tmpPos, hintIndex);
    return sample.point.y + 0.04;
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return {
    group,
    curve,
    roadMaterial,
    samples,
    totalLength,
    roadWidth,
    minimapPoints,
    bounds: { minX, maxX, minZ, maxZ },
    sampleClosest,
    sampleAtU,
    groundHeightAt,
    dispose,
  };
}

export interface EcoTowerPlacement {
  x: number;
  y: number;
  z: number;
  h: number;
  w: number;
  rot: number;
  clusterId?: number;
}

export function addBiophilicEcoTowers(
  parent: THREE.Group,
  placements: EcoTowerPlacement[],
  isNight: boolean,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): void {
  if (placements.length === 0) return;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // 1. Tapering Organic Eco-Tower Core (Lathe profile 0..1 height)
  const coreProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.58, 0.0),
    new THREE.Vector2(0.54, 0.16),
    new THREE.Vector2(0.47, 0.42),
    new THREE.Vector2(0.39, 0.68),
    new THREE.Vector2(0.30, 0.88),
    new THREE.Vector2(0.22, 0.97),
    new THREE.Vector2(0.11, 0.996),
    new THREE.Vector2(0.0, 1.0),
  ];
  const coreGeo = new THREE.LatheGeometry(coreProfile, 14);
  const facadeTex = createBuildingFacadeTexture(maxAnisotropy, isNight);
  facadeTex.repeat.set(2, 2);
  const coreMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: 0.34,
    metalness: 0.22,
    ...(isNight
      ? {
          emissiveMap: facadeTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.55,
        }
      : {}),
  });

  const cores = new THREE.InstancedMesh(coreGeo, coreMat, placements.length);
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.set(p.w, p.h, p.w * 0.86);
    dummy.updateMatrix();
    cores.setMatrixAt(i, dummy.matrix);
  }
  cores.instanceMatrix.needsUpdate = true;
  cores.computeBoundingSphere();
  parent.add(cores);
  disposables.push(coreGeo, facadeTex, coreMat);

  // 2. Sweeping Pearl-White Exoskeleton Sails / Curved Ribs (flaring at base)
  const finShape = new THREE.Shape();
  finShape.moveTo(0.24, 0.98);
  finShape.bezierCurveTo(0.36, 0.99, 0.50, 0.72, 0.58, 0.28);
  finShape.bezierCurveTo(0.64, 0.08, 0.82, 0.02, 0.94, 0.0);
  finShape.lineTo(0.76, 0.0);
  finShape.bezierCurveTo(0.60, 0.04, 0.50, 0.16, 0.46, 0.34);
  finShape.bezierCurveTo(0.38, 0.68, 0.28, 0.92, 0.16, 0.97);
  finShape.closePath();

  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 12,
  });
  finGeo.translate(0, 0, -0.11);

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: isNight ? 0xe2e8f0 : 0xf8fafc,
    roughness: 0.18,
    metalness: 0.08,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const fins = new THREE.InstancedMesh(finGeo, shellMat, placements.length * 2);
  let finIdx = 0;
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    // Primary sweeping white fin
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.set(p.w, p.h * 1.03, p.w * 0.9);
    dummy.updateMatrix();
    fins.setMatrixAt(finIdx++, dummy.matrix);

    // Secondary opposing curved fin
    dummy.rotation.set(0, p.rot + Math.PI * 0.88, 0);
    dummy.scale.set(p.w * 0.92, p.h * 0.88, p.w * 0.78);
    dummy.updateMatrix();
    fins.setMatrixAt(finIdx++, dummy.matrix);
  }
  fins.instanceMatrix.needsUpdate = true;
  fins.computeBoundingSphere();
  parent.add(fins);
  disposables.push(finGeo, shellMat);

  // 3. Lush Green Terraced Foliage Mounds & Hanging Canopy Clusters
  const foliageGeo = new THREE.IcosahedronGeometry(1, 1);
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.02,
  });

  const clustersPerTower = 5;
  const foliage = new THREE.InstancedMesh(foliageGeo, foliageMat, placements.length * clustersPerTower);
  let fIdx = 0;
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    for (let k = 0; k < clustersPerTower; k++) {
      const angle = p.rot + k * 1.32;
      const isBaseMound = k < 3;
      const heightFrac = isBaseMound ? 0.05 + k * 0.04 : 0.34 + (k - 3) * 0.26;
      const radiusFrac = isBaseMound ? 0.62 + (k % 2) * 0.18 : 0.38;
      const rx = Math.cos(angle) * p.w * radiusFrac;
      const rz = Math.sin(angle) * p.w * radiusFrac;
      const blobScale = isBaseMound ? p.w * (0.46 + (k % 2) * 0.14) : p.w * 0.25;

      dummy.position.set(p.x + rx, p.y + p.h * heightFrac, p.z + rz);
      dummy.rotation.set(k * 0.4, angle, k * 0.3);
      dummy.scale.set(blobScale * 1.35, blobScale * (isBaseMound ? 0.68 : 0.85), blobScale * 1.25);
      dummy.updateMatrix();
      foliage.setMatrixAt(fIdx, dummy.matrix);

      tint.setHSL(0.25 + ((i + k) % 5) * 0.018, 0.66, isNight ? 0.26 + (k % 3) * 0.04 : 0.35 + (k % 3) * 0.05);
      foliage.setColorAt(fIdx, tint);
      fIdx++;
    }
  }
  foliage.instanceMatrix.needsUpdate = true;
  if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;
  foliage.computeBoundingSphere();
  parent.add(foliage);
  disposables.push(foliageGeo, foliageMat);

  // 4. Flowing Pearl-White Curved Sky-Bridges Linking Adjacent Towers
  const bridgePairs: Array<{ a: EcoTowerPlacement; b: EcoTowerPlacement; dist: number }> = [];
  for (let i = 0; i < placements.length; i++) {
    const a = placements[i];
    let bestJ = -1;
    let bestDist = Infinity;
    for (let j = i + 1; j < placements.length; j++) {
      const b = placements[j];
      if ((a.clusterId ?? 0) !== (b.clusterId ?? 0)) continue;
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d >= 20 && d <= 96 && d < bestDist) {
        bestDist = d;
        bestJ = j;
      }
    }
    if (bestJ >= 0 && bridgePairs.length < 32) {
      bridgePairs.push({ a, b: placements[bestJ], dist: bestDist });
    }
  }

  if (bridgePairs.length > 0) {
    // Unit swooping bridge ribbon along Z in [0..1]
    const bSegs = 14;
    const bPos: number[] = [];
    const bIdx: number[] = [];
    for (let s = 0; s <= bSegs; s++) {
      const t = s / bSegs;
      const sag = -Math.sin(t * Math.PI) * 0.16;
      const flare = 1 + Math.sin(t * Math.PI) * 0.35;
      const hw = 0.5 * flare;
      // 4 vertices per cross-section: outer-left top, inner-left, inner-right, outer-right top
      bPos.push(
        -hw, sag + 0.07, t,
        -hw * 0.65, sag, t,
        hw * 0.65, sag, t,
        hw, sag + 0.07, t,
      );
      if (s < bSegs) {
        const base = s * 4;
        const next = (s + 1) * 4;
        for (let q = 0; q < 3; q++) {
          bIdx.push(base + q, base + q + 1, next + q);
          bIdx.push(base + q + 1, next + q + 1, next + q);
        }
      }
    }
    const bridgeGeo = new THREE.BufferGeometry();
    bridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    bridgeGeo.setIndex(bIdx);
    bridgeGeo.computeVertexNormals();

    const bridgeMat = new THREE.MeshPhysicalMaterial({
      color: isNight ? 0xe2e8f0 : 0xf8fafc,
      roughness: 0.18,
      metalness: 0.1,
      clearcoat: 0.85,
      side: THREE.DoubleSide,
    });

    const bridges = new THREE.InstancedMesh(bridgeGeo, bridgeMat, bridgePairs.length);
    for (let i = 0; i < bridgePairs.length; i++) {
      const { a, b, dist } = bridgePairs[i];
      const deckY = Math.max(a.y, b.y) + Math.min(a.h, b.h) * 0.25;
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      dummy.position.set(a.x, deckY, a.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(4.2, dist * 0.36, dist);
      dummy.updateMatrix();
      bridges.setMatrixAt(i, dummy.matrix);
    }
    bridges.instanceMatrix.needsUpdate = true;
    bridges.computeBoundingSphere();
    parent.add(bridges);
    disposables.push(bridgeGeo, bridgeMat);
  }
}

