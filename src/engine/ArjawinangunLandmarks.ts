import * as THREE from 'three';
import {
  createClayRoofTexture,
  createLandmarkSignTexture,
  createMosqueDomeTexture,
} from './ProceduralTextures';

export interface LandmarkPlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

interface LandmarkAssets {
  disposables: Array<{ dispose: () => void }>;
  creamMat: THREE.MeshStandardMaterial;
  peachMat: THREE.MeshStandardMaterial;
  yellowWallMat: THREE.MeshStandardMaterial;
  whiteMat: THREE.MeshStandardMaterial;
  darkBrownMat: THREE.MeshStandardMaterial;
  darkGlassMat: THREE.MeshStandardMaterial;
  redMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  brickMat: THREE.MeshStandardMaterial;
  concreteMat: THREE.MeshStandardMaterial;
  tuguYellowMat: THREE.MeshStandardMaterial;
  gentengMat: THREE.MeshStandardMaterial;
  goldRoofMat: THREE.MeshStandardMaterial;
  domeMat: THREE.MeshStandardMaterial;
  purpleFenceMat: THREE.MeshStandardMaterial;
  orangeFenceMat: THREE.MeshStandardMaterial;
}

function createLandmarkAssets(isNight: boolean, maxAnisotropy: number): LandmarkAssets {
  const disposables: Array<{ dispose: () => void }> = [];

  const domeTex = createMosqueDomeTexture(maxAnisotropy);
  const gentengTex = createClayRoofTexture(maxAnisotropy, '#5b2e1d');
  const goldTileTex = createClayRoofTexture(maxAnisotropy, '#ca8a04');
  disposables.push(domeTex, gentengTex, goldTileTex);

  const mat = (opts: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial(opts);
    disposables.push(m);
    return m;
  };

  return {
    disposables,
    creamMat: mat({ color: 0xf1e6d2, roughness: 0.78 }),
    peachMat: mat({ color: 0xd9a883, roughness: 0.78 }),
    yellowWallMat: mat({ color: 0xeab308, roughness: 0.72 }),
    whiteMat: mat({ color: 0xf8fafc, roughness: 0.72 }),
    darkBrownMat: mat({ color: 0x3b2820, roughness: 0.75 }),
    darkGlassMat: mat({
      color: 0x0f172a,
      roughness: 0.22,
      metalness: 0.35,
      ...(isNight ? { emissive: 0xfde68a, emissiveIntensity: 0.45 } : {}),
    }),
    redMat: mat({ color: 0xb91c1c, roughness: 0.55 }),
    goldMat: mat({ color: 0xfacc15, roughness: 0.42, metalness: 0.25 }),
    brickMat: mat({ color: 0xa6442a, roughness: 0.85 }),
    concreteMat: mat({ color: 0x9ca3af, roughness: 0.88 }),
    tuguYellowMat: mat({ color: 0xfacc15, roughness: 0.5 }),
    gentengMat: mat({ map: gentengTex, roughness: 0.78 }),
    goldRoofMat: mat({ map: goldTileTex, roughness: 0.5, metalness: 0.15 }),
    domeMat: mat({
      map: domeTex,
      roughness: 0.38,
      metalness: 0.12,
      ...(isNight ? { emissiveMap: domeTex, emissive: 0xffffff, emissiveIntensity: 0.28 } : {}),
    }),
    purpleFenceMat: mat({ color: 0x6b21a8, roughness: 0.65 }),
    orangeFenceMat: mat({ color: 0xc2410c, roughness: 0.6 }),
  };
}

function addPlinth(
  target: THREE.Group,
  w: number,
  d: number,
  mat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
) {
  const geo = new THREE.BoxGeometry(w, 6.0, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -2.9;
  mesh.receiveShadow = true;
  target.add(mesh);
  disposables.push(geo);
}

function addLatticeMast(
  target: THREE.Group,
  x: number,
  baseY: number,
  z: number,
  height: number,
  baseW: number,
  topW: number,
  assets: LandmarkAssets,
) {
  const segs = Math.max(4, Math.round(height / 2.2));
  const segH = height / segs;
  const strutGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 5);
  assets.disposables.push(strutGeo);

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const y0 = baseY + i * segH;
    const yMid = y0 + segH * 0.5;
    const r0 = THREE.MathUtils.lerp(baseW * 0.5, topW * 0.5, (t0 + t1) * 0.5);
    const mat = i % 2 === 0 ? assets.redMat : assets.whiteMat;

    // 4 corner legs + ring band
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(strutGeo, mat);
        leg.scale.set(1, segH * 1.04, 1);
        leg.position.set(x + sx * r0, yMid, z + sz * r0);
        target.add(leg);
      }
    }
    const ringGeo = new THREE.BoxGeometry(r0 * 2.1, 0.12, r0 * 2.1);
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.position.set(x, y0 + segH, z);
    target.add(ring);
    assets.disposables.push(ringGeo);
  }
}

// 1. Masjid Jami' Fadlullah Arjawinangun (green-white chevron dome, tall ornate minaret, Candi Bentar gates)
function buildMasjidFadlullah(assets: LandmarkAssets, maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  const d = assets.disposables;
  addPlinth(g, 28, 24, assets.concreteMat, d);

  // Main 2-story peach-beige prayer hall
  const hallGeo = new THREE.BoxGeometry(20, 7.2, 15);
  const hall = new THREE.Mesh(hallGeo, assets.peachMat);
  hall.position.set(2, 3.7, -1);
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  // Upper cornice trim
  const corniceGeo = new THREE.BoxGeometry(21.2, 0.7, 16.2);
  const cornice = new THREE.Mesh(corniceGeo, assets.creamMat);
  cornice.position.set(2, 7.5, -1);
  g.add(cornice);

  // Front entrance portico + illuminated arched windows
  const porticoGeo = new THREE.BoxGeometry(8.5, 4.4, 2.2);
  const portico = new THREE.Mesh(porticoGeo, assets.creamMat);
  portico.position.set(2, 2.3, 7.0);
  g.add(portico);

  const winGeo = new THREE.BoxGeometry(1.5, 2.1, 0.3);
  for (let wx = -5.5; wx <= 9.5; wx += 2.5) {
    const wMesh = new THREE.Mesh(winGeo, assets.darkGlassMat);
    wMesh.position.set(wx, 5.2, 6.55);
    g.add(wMesh);
  }

  // Iconic Green-and-White Chevron Main Dome
  const drumGeo = new THREE.CylinderGeometry(4.4, 4.6, 1.4, 20);
  const drum = new THREE.Mesh(drumGeo, assets.creamMat);
  drum.position.set(2, 8.3, -1);
  g.add(drum);

  const domeGeo = new THREE.SphereGeometry(4.7, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const dome = new THREE.Mesh(domeGeo, assets.domeMat);
  dome.position.set(2, 8.8, -1);
  dome.castShadow = true;
  g.add(dome);

  const spireGeo = new THREE.ConeGeometry(0.32, 1.8, 10);
  const spire = new THREE.Mesh(spireGeo, assets.goldMat);
  spire.position.set(2, 14.1, -1);
  g.add(spire);

  // Towering Ornate Left Minaret Tower (height ~24m)
  const mx = -10.5;
  const mz = 4.2;
  const mBaseGeo = new THREE.BoxGeometry(3.8, 6.8, 3.8);
  const mBase = new THREE.Mesh(mBaseGeo, assets.peachMat);
  mBase.position.set(mx, 3.5, mz);
  mBase.castShadow = true;
  g.add(mBase);

  const mBalconyGeo = new THREE.BoxGeometry(4.6, 0.7, 4.6);
  const mBalc1 = new THREE.Mesh(mBalconyGeo, assets.creamMat);
  mBalc1.position.set(mx, 7.1, mz);
  g.add(mBalc1);

  const mShaftGeo = new THREE.CylinderGeometry(1.35, 1.55, 10.5, 12);
  const mShaft = new THREE.Mesh(mShaftGeo, assets.peachMat);
  mShaft.position.set(mx, 12.6, mz);
  mShaft.castShadow = true;
  g.add(mShaft);

  const mBalc2Geo = new THREE.CylinderGeometry(2.0, 1.6, 0.75, 12);
  const mBalc2 = new THREE.Mesh(mBalc2Geo, assets.creamMat);
  mBalc2.position.set(mx, 18.0, mz);
  g.add(mBalc2);

  const mLanternGeo = new THREE.CylinderGeometry(0.95, 1.05, 2.8, 10);
  const mLantern = new THREE.Mesh(mLanternGeo, assets.creamMat);
  mLantern.position.set(mx, 19.7, mz);
  g.add(mLantern);

  const mCapGeo = new THREE.SphereGeometry(1.05, 14, 10);
  const mCap = new THREE.Mesh(mCapGeo, assets.peachMat);
  mCap.scale.set(1, 1.4, 1);
  mCap.position.set(mx, 21.8, mz);
  g.add(mCap);

  const mFinial = new THREE.Mesh(spireGeo, assets.goldMat);
  mFinial.position.set(mx, 23.8, mz);
  g.add(mFinial);

  // Front Red Cirebon Brick Candi Bentar Split Gates
  const gatePillarGeo = new THREE.BoxGeometry(1.4, 3.8, 1.4);
  const gateStepGeo = new THREE.BoxGeometry(1.9, 0.8, 1.9);
  for (const gx of [-1.2, 5.2]) {
    const gp = new THREE.Mesh(gatePillarGeo, assets.brickMat);
    gp.position.set(gx, 2.0, 9.6);
    const gs = new THREE.Mesh(gateStepGeo, assets.brickMat);
    gs.position.set(gx, 0.6, 9.6);
    g.add(gp, gs);
  }

  // Mosque Front Name Sign
  const signTex = createLandmarkSignTexture(
    '#f8fafc',
    '#14532d',
    "MASJID JAMI' FADLULLAH",
    'ARJAWINANGUN',
    maxAnisotropy,
    '#15803d',
  );
  const signGeo = new THREE.BoxGeometry(6.4, 1.3, 0.2);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 });
  const sign = new THREE.Mesh(signGeo, signMat);
  sign.position.set(2, 3.9, 8.2);
  g.add(sign);

  d.push(
    hallGeo,
    corniceGeo,
    porticoGeo,
    winGeo,
    drumGeo,
    domeGeo,
    spireGeo,
    mBaseGeo,
    mBalconyGeo,
    mShaftGeo,
    mBalc2Geo,
    mLanternGeo,
    mCapGeo,
    gatePillarGeo,
    gateStepGeo,
    signTex,
    signGeo,
    signMat,
  );
  return g;
}

// 2. Gereja GBI Bethel Arjawinangun (3 stepped gables, dark brown trim, cross & circular emblem)
function buildGerejaBethel(assets: LandmarkAssets, maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  const d = assets.disposables;
  addPlinth(g, 19, 16, assets.concreteMat, d);

  const bodyGeo = new THREE.BoxGeometry(16, 7.6, 12);
  const body = new THREE.Mesh(bodyGeo, assets.creamMat);
  body.position.set(0, 3.9, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Three stepped gable crowns (center taller, outer bays lower)
  const centerCrownGeo = new THREE.ConeGeometry(3.8, 3.0, 4);
  centerCrownGeo.rotateY(Math.PI / 4);
  const centerCrown = new THREE.Mesh(centerCrownGeo, assets.darkBrownMat);
  centerCrown.scale.set(1.25, 1, 0.45);
  centerCrown.position.set(0, 9.0, 5.2);
  g.add(centerCrown);

  const sideCrownGeo = new THREE.ConeGeometry(2.6, 2.1, 4);
  sideCrownGeo.rotateY(Math.PI / 4);
  for (const sx of [-5.0, 5.0]) {
    const sc = new THREE.Mesh(sideCrownGeo, assets.darkBrownMat);
    sc.scale.set(1.2, 1, 0.45);
    sc.position.set(sx, 8.4, 5.2);
    g.add(sc);
  }

  // Vertical dark-brown pilasters
  const pilasterGeo = new THREE.BoxGeometry(0.55, 8.2, 0.55);
  for (const px of [-7.4, -2.7, 2.7, 7.4]) {
    const pil = new THREE.Mesh(pilasterGeo, assets.darkBrownMat);
    pil.position.set(px, 4.1, 6.05);
    g.add(pil);
  }

  // Centered Brown Cross + Circular Emblem above
  const crossVGeo = new THREE.BoxGeometry(0.42, 2.4, 0.25);
  const crossHGeo = new THREE.BoxGeometry(1.4, 0.4, 0.25);
  const crossV = new THREE.Mesh(crossVGeo, assets.darkBrownMat);
  crossV.position.set(0, 5.8, 6.12);
  const crossH = new THREE.Mesh(crossHGeo, assets.darkBrownMat);
  crossH.position.set(0, 6.25, 6.12);
  g.add(crossV, crossH);

  const emblemGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.2, 16);
  emblemGeo.rotateX(Math.PI / 2);
  const emblem = new THREE.Mesh(emblemGeo, assets.whiteMat);
  emblem.position.set(0, 7.9, 6.12);
  g.add(emblem);

  // Porch canopy & signboard
  const awningGeo = new THREE.BoxGeometry(16.6, 0.35, 2.6);
  const awning = new THREE.Mesh(awningGeo, assets.darkBrownMat);
  awning.position.set(0, 3.2, 7.1);
  awning.rotation.x = 0.14;
  g.add(awning);

  const signTex = createLandmarkSignTexture(
    '#2c1e18',
    '#f8fafc',
    'GBI BETHEL',
    'ARJAWINANGUN',
    maxAnisotropy,
  );
  const signGeo = new THREE.BoxGeometry(6.8, 1.15, 0.2);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 });
  const sign = new THREE.Mesh(signGeo, signMat);
  sign.position.set(0, 2.65, 8.2);
  g.add(sign);

  d.push(
    bodyGeo,
    centerCrownGeo,
    sideCrownGeo,
    pilasterGeo,
    crossVGeo,
    crossHGeo,
    emblemGeo,
    awningGeo,
    signTex,
    signGeo,
    signMat,
  );
  return g;
}

// 3. Kelenteng / Vihara Arjawinangun (red columns, golden curved Chinese pagoda roof, purple/gold fence)
function buildKelentengVihara(assets: LandmarkAssets): THREE.Group {
  const g = new THREE.Group();
  const d = assets.disposables;
  addPlinth(g, 16, 14, assets.concreteMat, d);

  const innerGeo = new THREE.BoxGeometry(13.2, 4.6, 9.2);
  const inner = new THREE.Mesh(innerGeo, assets.redMat);
  inner.position.set(0, 2.4, -0.8);
  inner.castShadow = true;
  g.add(inner);

  // Red verandah columns & golden eaves beam
  const colGeo = new THREE.CylinderGeometry(0.32, 0.36, 4.2, 10);
  for (const cx of [-5.6, -1.9, 1.9, 5.6]) {
    const col = new THREE.Mesh(colGeo, assets.redMat);
    col.position.set(cx, 2.2, 5.2);
    g.add(col);
  }
  const beamGeo = new THREE.BoxGeometry(14.4, 0.5, 0.6);
  const beam = new THREE.Mesh(beamGeo, assets.goldMat);
  beam.position.set(0, 4.3, 5.2);
  g.add(beam);

  // Purple ornamental gate fence
  const fenceGeo = new THREE.BoxGeometry(13.8, 1.4, 0.25);
  const fence = new THREE.Mesh(fenceGeo, assets.purpleFenceMat);
  fence.position.set(0, 0.85, 5.8);
  g.add(fence);

  // Layered Golden-Yellow Chinese Pagoda Roof with upturned corner horns
  const lowerRoofGeo = new THREE.ConeGeometry(10.8, 2.5, 4);
  lowerRoofGeo.rotateY(Math.PI / 4);
  const lowerRoof = new THREE.Mesh(lowerRoofGeo, assets.goldRoofMat);
  lowerRoof.scale.set(1.18, 1, 0.92);
  lowerRoof.position.set(0, 5.7, 0.2);
  lowerRoof.castShadow = true;
  g.add(lowerRoof);

  const upperRoofGeo = new THREE.ConeGeometry(7.2, 2.2, 4);
  upperRoofGeo.rotateY(Math.PI / 4);
  const upperRoof = new THREE.Mesh(upperRoofGeo, assets.goldRoofMat);
  upperRoof.scale.set(1.22, 1, 0.88);
  upperRoof.position.set(0, 7.6, -0.3);
  g.add(upperRoof);

  const ridgeGeo = new THREE.BoxGeometry(9.6, 0.45, 0.45);
  const ridge = new THREE.Mesh(ridgeGeo, assets.goldMat);
  ridge.position.set(0, 8.75, -0.3);
  g.add(ridge);

  const hornGeo = new THREE.ConeGeometry(0.4, 1.6, 6);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, assets.goldMat);
      horn.position.set(sx * 7.8, 5.0, sz * 5.6 + 0.2);
      horn.rotation.z = sx * -0.55;
      horn.rotation.x = sz * 0.45;
      g.add(horn);
    }
  }

  d.push(innerGeo, colGeo, beamGeo, fenceGeo, lowerRoofGeo, upperRoofGeo, ridgeGeo, hornGeo);
  return g;
}

// 4. Kantor Pos Arjawinangun 45162 (yellow walls, dark genteng roof, orange fence & pole sign)
function buildKantorPos(assets: LandmarkAssets, maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  const d = assets.disposables;
  addPlinth(g, 16, 15, assets.concreteMat, d);

  const wallGeo = new THREE.BoxGeometry(12.5, 4.2, 9.2);
  const wall = new THREE.Mesh(wallGeo, assets.yellowWallMat);
  wall.position.set(0, 2.2, -1.0);
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // Dark stone wainscot base
  const wainscotGeo = new THREE.BoxGeometry(12.7, 1.0, 9.4);
  const wainscot = new THREE.Mesh(wainscotGeo, assets.darkBrownMat);
  wainscot.position.set(0, 0.6, -1.0);
  g.add(wainscot);

  // Pitched dark-brown genteng clay tile roof
  const roofGeo = new THREE.ConeGeometry(9.8, 3.4, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, assets.gentengMat);
  roof.scale.set(1.15, 1, 0.9);
  roof.position.set(0, 5.9, -1.0);
  roof.castShadow = true;
  g.add(roof);

  // Front wooden/glass entrance
  const doorGeo = new THREE.BoxGeometry(3.2, 2.8, 0.4);
  const door = new THREE.Mesh(doorGeo, assets.darkBrownMat);
  door.position.set(0, 1.5, 3.7);
  g.add(door);

  // Concrete pillars & orange-red iron gate fence
  const pillarGeo = new THREE.BoxGeometry(0.75, 2.2, 0.75);
  for (const px of [-6.0, -1.8, 1.8, 6.0]) {
    const p = new THREE.Mesh(pillarGeo, assets.whiteMat);
    p.position.set(px, 1.2, 5.8);
    g.add(p);
  }
  const railGeo = new THREE.BoxGeometry(4.0, 1.2, 0.18);
  for (const rx of [-3.9, 3.9]) {
    const r = new THREE.Mesh(railGeo, assets.orangeFenceMat);
    r.position.set(rx, 0.95, 5.8);
    g.add(r);
  }

  // Prominent Pole Signboard: KANTOR POS ARJAWINANGUN 45162
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.16, 4.8, 8);
  const pole = new THREE.Mesh(poleGeo, assets.darkBrownMat);
  pole.position.set(5.2, 2.4, 6.2);
  g.add(pole);

  const signTex = createLandmarkSignTexture(
    '#f8fafc',
    '#111827',
    'KANTOR POS',
    'ARJAWINANGUN 45162',
    maxAnisotropy,
    '#ea580c',
  );
  const signGeo = new THREE.BoxGeometry(4.4, 1.8, 0.25);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 });
  const sign = new THREE.Mesh(signGeo, signMat);
  sign.position.set(5.2, 4.7, 6.2);
  g.add(sign);

  d.push(wallGeo, wainscotGeo, roofGeo, doorGeo, pillarGeo, railGeo, poleGeo, signTex, signGeo, signMat);
  return g;
}

// 5. Menara Air PDAM Arjawinangun (tall mushroom conical water tower + red-white lattice mast on top)
function buildMenaraAir(assets: LandmarkAssets): THREE.Group {
  const g = new THREE.Group();
  const d = assets.disposables;
  addPlinth(g, 9, 9, assets.concreteMat, d);

  const profile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(2.15, 0),
    new THREE.Vector2(1.9, 13.5),
    new THREE.Vector2(3.65, 19.5),
    new THREE.Vector2(3.9, 21.5),
    new THREE.Vector2(3.55, 22.4),
    new THREE.Vector2(0.01, 22.6),
  ];
  const towerGeo = new THREE.LatheGeometry(profile, 20);
  const tower = new THREE.Mesh(towerGeo, assets.concreteMat);
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);

  // Dark weathered ring bands on shaft & cone tank
  const bandGeo = new THREE.CylinderGeometry(2.05, 2.08, 0.4, 20);
  for (const by of [3.5, 6.5, 9.5, 12.5]) {
    const b = new THREE.Mesh(bandGeo, assets.darkBrownMat);
    b.position.y = by;
    g.add(b);
  }

  // Red-and-white lattice telecom antenna mast mounted atop the water tower
  addLatticeMast(g, 0, 22.6, 0, 7.5, 1.2, 0.55, assets);

  d.push(towerGeo, bandGeo);
  return g;
}

// 6. Kantor Telkom Arjawinangun (white 2-story building, blue Telkom sign, red-white telecom tower)
function buildKantorTelkom(assets: LandmarkAssets, maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  const d = assets.disposables;
  addPlinth(g, 18, 16, assets.concreteMat, d);

  // White 2-story building
  const wallGeo = new THREE.BoxGeometry(12, 6.6, 10);
  const wall = new THREE.Mesh(wallGeo, assets.whiteMat);
  wall.position.set(-1.5, 3.4, -1.0);
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // Dark glass upper story windows
  const winGeo = new THREE.BoxGeometry(2.8, 1.9, 0.25);
  for (const wx of [-4.6, -1.5, 1.6]) {
    const w = new THREE.Mesh(winGeo, assets.darkGlassMat);
    w.position.set(wx, 4.9, 4.05);
    g.add(w);
  }

  // Ground floor canopy
  const canopyGeo = new THREE.BoxGeometry(8.5, 0.35, 2.4);
  const canopy = new THREE.Mesh(canopyGeo, assets.gentengMat);
  canopy.position.set(-1.5, 3.0, 5.1);
  canopy.rotation.x = 0.18;
  g.add(canopy);

  // Pitched genteng roof
  const roofGeo = new THREE.ConeGeometry(9.2, 3.2, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, assets.gentengMat);
  roof.scale.set(1.18, 1, 0.92);
  roof.position.set(-1.5, 8.2, -1.0);
  roof.castShadow = true;
  g.add(roof);

  // Blue TELKOM ARJAWINANGUN Signboard
  const signTex = createLandmarkSignTexture(
    '#1e3a8a',
    '#ffffff',
    'TELKOM',
    'ARJAWINANGUN',
    maxAnisotropy,
    '#dc2626',
  );
  const signGeo = new THREE.BoxGeometry(5.6, 2.1, 0.28);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.38 });
  const sign = new THREE.Mesh(signGeo, signMat);
  sign.position.set(-4.6, 4.2, 6.3);
  g.add(sign);

  const postGeo = new THREE.CylinderGeometry(0.14, 0.14, 4.2, 8);
  const post = new THREE.Mesh(postGeo, assets.concreteMat);
  post.position.set(-4.6, 2.1, 6.3);
  g.add(post);

  // Red-and-White Flag Pole
  const flagPoleGeo = new THREE.CylinderGeometry(0.06, 0.08, 6.5, 6);
  const flagPole = new THREE.Mesh(flagPoleGeo, assets.whiteMat);
  flagPole.position.set(-1.5, 3.25, 6.6);
  g.add(flagPole);

  const flagRedGeo = new THREE.BoxGeometry(1.5, 0.45, 0.06);
  const flagRed = new THREE.Mesh(flagRedGeo, assets.redMat);
  flagRed.position.set(-0.75, 6.1, 6.6);
  const flagWhite = new THREE.Mesh(flagRedGeo, assets.whiteMat);
  flagWhite.position.set(-0.75, 5.65, 6.6);
  g.add(flagRed, flagWhite);

  // Tall Red-and-White Lattice Telecom Tower right beside building
  addLatticeMast(g, 6.5, 0.1, 2.0, 20.0, 2.4, 0.8, assets);

  d.push(wallGeo, winGeo, canopyGeo, roofGeo, signTex, signGeo, signMat, postGeo, flagPoleGeo, flagRedGeo);
  return g;
}

// 7. Tugu Kuning Arjawinangun (yellow tapered obelisk with 4 curved white corner buttress fins)
function buildTuguKuning(assets: LandmarkAssets): THREE.Group {
  const g = new THREE.Group();
  const d = assets.disposables;
  addPlinth(g, 8.5, 8.5, assets.concreteMat, d);

  // Circular roundabout concrete curb pad
  const padGeo = new THREE.CylinderGeometry(4.2, 4.5, 0.35, 20);
  const pad = new THREE.Mesh(padGeo, assets.concreteMat);
  pad.position.y = 0.18;
  pad.receiveShadow = true;
  g.add(pad);

  // White square plinth
  const baseGeo = new THREE.BoxGeometry(2.3, 2.2, 2.3);
  const base = new THREE.Mesh(baseGeo, assets.whiteMat);
  base.position.y = 1.4;
  base.castShadow = true;
  g.add(base);

  // 4 Curved White Buttress Fins around the plinth
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(1.7, 0);
  finShape.bezierCurveTo(1.1, 0.25, 0.85, 1.65, 0, 1.9);
  finShape.closePath();

  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  finGeo.translate(0, 0, -0.22);

  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(finGeo, assets.whiteMat);
    fin.position.y = 0.35;
    fin.rotation.y = (i * Math.PI) / 2;
    fin.translateX(1.05);
    fin.castShadow = true;
    g.add(fin);
  }

  // Tall Bright Yellow Tapered Obelisk Spire
  const obeliskGeo = new THREE.CylinderGeometry(0.45, 0.98, 7.2, 4);
  obeliskGeo.rotateY(Math.PI / 4);
  const obelisk = new THREE.Mesh(obeliskGeo, assets.tuguYellowMat);
  obelisk.position.y = 6.1;
  obelisk.castShadow = true;
  g.add(obelisk);

  const tipGeo = new THREE.ConeGeometry(0.64, 0.95, 4);
  tipGeo.rotateY(Math.PI / 4);
  const tip = new THREE.Mesh(tipGeo, assets.tuguYellowMat);
  tip.position.y = 10.15;
  g.add(tip);

  // Dark commemorative plaque on front
  const plaqueGeo = new THREE.BoxGeometry(0.65, 0.95, 0.1);
  const plaque = new THREE.Mesh(plaqueGeo, assets.darkBrownMat);
  plaque.position.set(0, 1.65, 1.18);
  g.add(plaque);

  d.push(padGeo, baseGeo, finGeo, obeliskGeo, tipGeo, plaqueGeo);
  return g;
}

export interface PlacedLandmark {
  x: number;
  z: number;
}

export function addArjawinangunLandmarks(
  parent: THREE.Group,
  samples: Array<{ u: number; point: THREE.Vector3; tangent: THREE.Vector3; right: THREE.Vector3 }>,
  roadWidth: number,
  isNight: boolean,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): PlacedLandmark[] {
  const assets = createLandmarkAssets(isNight, maxAnisotropy);
  for (const d of assets.disposables) {
    disposables.push(d);
  }

  const halfW = roadWidth * 0.5;
  const totalSegs = samples.length;
  const placed: PlacedLandmark[] = [];

  const isClearOfRoad = (cx: number, cz: number, minClear: number): boolean => {
    const minSq = minClear * minClear;
    for (let i = 0; i < totalSegs; i += 2) {
      const p = samples[i].point;
      const dx = cx - p.x;
      const dz = cz - p.z;
      if (dx * dx + dz * dz < minSq) return false;
    }
    return true;
  };

  const tryPlace = (
    uTarget: number,
    preferredSide: 1 | -1,
    lateralExtra: number,
    minRoadClearance: number,
    buildFn: () => THREE.Group,
  ) => {
    const idx = Math.floor(((uTarget % 1) + 1) % 1 * totalSegs);
    const s = samples[idx];

    for (const side of [preferredSide, -preferredSide as 1 | -1]) {
      for (const extra of [lateralExtra, lateralExtra + 7, lateralExtra + 14]) {
        const dist = halfW + extra;
        const cx = s.point.x + s.right.x * side * dist;
        const cz = s.point.z + s.right.z * side * dist;
        if (isClearOfRoad(cx, cz, minRoadClearance)) {
          const landmark = buildFn();
          // Face landmark front (+Z local) toward the road centerline
          const yaw = Math.atan2(-s.right.x * side, -s.right.z * side);
          landmark.position.set(cx, s.point.y - 0.1, cz);
          landmark.rotation.y = yaw;
          parent.add(landmark);
          placed.push({ x: cx, z: cz });
          return;
        }
      }
    }
  };

  // Place all 7 iconic Arjawinangun landmarks distributed clearly around every lap:
  // Sector 1: Gereja GBI Bethel (left) & Kelenteng (right) facing each other like Photo 1!
  tryPlace(0.08, -1, 16.5, halfW + 10.5, () => buildGerejaBethel(assets, maxAnisotropy));
  tryPlace(0.09, 1, 15.5, halfW + 10.0, () => buildKelentengVihara(assets));

  // Sector 2: Masjid Jami' Fadlullah Arjawinangun
  tryPlace(0.22, 1, 20.5, halfW + 12.5, () => buildMasjidFadlullah(assets, maxAnisotropy));

  // Sector 3: Tugu Kuning Arjawinangun
  tryPlace(0.36, -1, 12.5, halfW + 9.2, () => buildTuguKuning(assets));

  // Sector 4: Kantor Pos Arjawinangun 45162
  tryPlace(0.51, 1, 16.0, halfW + 10.2, () => buildKantorPos(assets, maxAnisotropy));

  // Sector 5: Menara Air PDAM Arjawinangun
  tryPlace(0.67, -1, 14.5, halfW + 9.5, () => buildMenaraAir(assets));

  // Sector 6: Kantor Telkom Arjawinangun + Tower
  tryPlace(0.83, 1, 17.5, halfW + 10.8, () => buildKantorTelkom(assets, maxAnisotropy));

  return placed;
}
