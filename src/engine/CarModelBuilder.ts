import * as THREE from 'three';
import { VehicleCategory, VehicleCustomization, VehicleSpec } from '../types/game';
import {
  createBrakeDiscTexture,
  createCarbonWeaveTexture,
  createCarLiveryTexture,
  createContactShadowTexture,
  createMP4XWheelSidewallTexture,
  createRearWingTexture,
  createSupraHoodTexture,
  createSupraSideLiveryTexture,
  createWindshieldBannerTexture,
} from './ProceduralTextures';

export interface CarRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  frontLeftSteer: THREE.Group;
  frontRightSteer: THREE.Group;
  wheelSpinGroups: THREE.Group[];
  brakeDiscMaterials: THREE.MeshStandardMaterial[];
  tailLightMaterial: THREE.MeshStandardMaterial;
  headLightMaterial: THREE.MeshStandardMaterial;
  headLightSpots: THREE.SpotLight[];
  headLightBeams: THREE.Mesh[];
  nitroFlames: THREE.Mesh[];
  frontBumper: THREE.Mesh;
  rearWing: THREE.Group;
  liveryTexture: THREE.CanvasTexture;
  dispose: () => void;
}

let sharedContactShadowTex: THREE.CanvasTexture | null = null;

function getCoupeScale(category: VehicleCategory): { lenScale: number; widScale: number } {
  switch (category) {
    case 'City Car':
      return { lenScale: 0.9, widScale: 0.94 };
    case 'Touring Car':
    case 'Sports Car':
      return { lenScale: 0.98, widScale: 0.99 };
    case 'Prototype Racing':
    case 'Hypercar':
      return { lenScale: 1.03, widScale: 1.03 };
    default:
      return { lenScale: 1.0, widScale: 1.0 };
  }
}

function buildPlanarUVSideSkin(
  shape: THREE.Shape,
  zFront: number,
  zRear: number,
  yBottom: number,
  yTop: number,
  isLeftSide: boolean,
): THREE.ShapeGeometry {
  const geo = new THREE.ShapeGeometry(shape, 16);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  const spanZ = Math.max(0.001, zFront - zRear);
  const spanY = Math.max(0.001, yTop - yBottom);

  for (let i = 0; i < pos.count; i++) {
    // Shape X maps to car Z after rotateY(-Math.PI / 2), Shape Y maps to car Y
    const sx = pos.getX(i);
    const sy = pos.getY(i);
    const u = isLeftSide
      ? THREE.MathUtils.clamp((zFront - sx) / spanZ, 0, 1)
      : THREE.MathUtils.clamp((sx - zRear) / spanZ, 0, 1);
    const v = THREE.MathUtils.clamp((sy - yBottom) / spanY, 0, 1);
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.rotateY(-Math.PI / 2);

  if (isLeftSide && geo.index) {
    const idx = geo.index.array as Uint16Array | Uint32Array;
    for (let i = 0; i < idx.length; i += 3) {
      const tmp = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = tmp;
    }
    geo.index.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

export function buildProceduralCar(
  spec: VehicleSpec,
  customization: VehicleCustomization,
  options: {
    maxAnisotropy: number;
    isSoftwareGl: boolean;
    withSpotLights?: boolean;
  },
): CarRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const scale = getCoupeScale(spec.category);
  const wideExtra =
    customization.bodyKit === 'widebody-gt' || customization.bodyKit === 'endurance-carbon' ? 0.12 : 0;

  const totalLength = 4.64 * scale.lenScale;
  const totalWidth = (2.06 + wideExtra) * scale.widScale;
  const halfL = totalLength * 0.5;
  const halfW = totalWidth * 0.5;
  const bodyW = totalWidth * 0.85;
  const wheelR = 0.35;
  const wheelW = 0.32;
  const yFloor = 0.11;
  const bevelT = 0.065;
  const isAdvanSupra = customization.livery === 'advan-supra';

  const disposables: Array<{ dispose: () => void }> = [];

  // Ground contact shadow plane
  if (!sharedContactShadowTex) {
    sharedContactShadowTex = createContactShadowTexture();
  }
  const shadowGeo = new THREE.PlaneGeometry(totalWidth * 1.42, totalLength * 1.24);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: sharedContactShadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);
  disposables.push(shadowGeo, shadowMat);

  // Procedural Textures
  const liveryTexture = createCarLiveryTexture(customization, options.maxAnisotropy);
  const carbonTex = createCarbonWeaveTexture(options.maxAnisotropy);
  const rotorTex = createBrakeDiscTexture(options.maxAnisotropy);
  const bannerTex = createWindshieldBannerTexture(options.maxAnisotropy);
  const sidewallTex = createMP4XWheelSidewallTexture(
    customization.rimColor,
    customization.rimStyle === 'aero-disc',
    options.maxAnisotropy,
  );
  const wingBannerTex = createRearWingTexture(
    customization.sticker || 'ADVAN',
    customization.secondaryColor,
    options.maxAnisotropy,
  );
  disposables.push(liveryTexture, carbonTex, rotorTex, bannerTex, sidewallTex, wingBannerTex);

  const primaryColor = new THREE.Color(customization.bodyColor);
  const secondaryColor = new THREE.Color(customization.secondaryColor);

  const bodyShellMat = new THREE.MeshPhysicalMaterial({
    color: isAdvanSupra ? primaryColor : 0xffffff,
    map: isAdvanSupra ? null : liveryTexture,
    metalness: customization.metallic,
    roughness: Math.max(0.14, customization.roughness),
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 0.85,
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: secondaryColor,
    metalness: 0.35,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 0.85,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: carbonTex,
    roughness: 0.32,
    metalness: 0.28,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.7,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e13,
    roughness: 0.45,
    metalness: 0.25,
  });

  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bannerTex,
    roughness: 0.25,
    metalness: 0.18,
  });

  const canopyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c1422,
    metalness: 0.14,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transmission: options.isSoftwareGl ? 0 : 0.48,
    transparent: true,
    opacity: options.isSoftwareGl ? 0.68 : 0.84,
    ior: 1.52,
    envMapIntensity: 0.95,
  });

  const headLightMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(customization.headlightTint),
    emissive: new THREE.Color(customization.headlightTint),
    emissiveIntensity: 1.6,
    roughness: 0.12,
  });

  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xff1e2d,
    emissive: 0xff1122,
    emissiveIntensity: 1.25,
    roughness: 0.16,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: isAdvanSupra ? 0xdc2626 : 0xfacc15,
    metalness: 0.55,
    roughness: 0.25,
  });

  disposables.push(
    bodyShellMat,
    accentMat,
    carbonMat,
    darkTrimMat,
    bannerMat,
    canopyGlassMat,
    headLightMaterial,
    tailLightMaterial,
    caliperMat,
  );

  // 1. Toyota GR Supra (A90) Muscular Coupe Profile (long curving hood -> rearward cabin -> ducktail)
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-halfL * 0.92, yFloor + 0.04);
  lowerShape.lineTo(halfL * 0.91, yFloor + 0.04);
  lowerShape.lineTo(halfL * 0.96, yFloor + 0.22); // Low nose chin
  lowerShape.lineTo(halfL * 0.92, yFloor + 0.36); // Protruding F1 nose crest
  lowerShape.quadraticCurveTo(halfL * 0.62, yFloor + 0.57, halfL * 0.18, yFloor + 0.65); // Long Supra hood curve
  lowerShape.lineTo(-halfL * 0.42, yFloor + 0.67); // Door beltline kick-up
  lowerShape.quadraticCurveTo(-halfL * 0.72, yFloor + 0.73, -halfL * 0.91, yFloor + 0.72); // Rear haunch & ducktail lip
  lowerShape.lineTo(-halfL * 0.94, yFloor + 0.2);
  lowerShape.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: bodyW,
    bevelEnabled: true,
    bevelThickness: bevelT,
    bevelSize: 0.048,
    bevelSegments: 4,
  });
  lowerGeo.translate(0, 0, -bodyW * 0.5);
  lowerGeo.rotateY(-Math.PI / 2);
  const lowerMesh = new THREE.Mesh(lowerGeo, bodyShellMat);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  chassisGroup.add(lowerMesh);
  disposables.push(lowerGeo);

  // 2. Sculpted ADVAN Side Skins & Hood Livery Panel (UV-mapped without extrusion stretch)
  if (isAdvanSupra) {
    const sideTexLeft = createSupraSideLiveryTexture(
      customization.bodyColor,
      customization.secondaryColor,
      customization.sticker || 'ADVAN',
      options.maxAnisotropy,
      false,
    );
    const sideTexRight = createSupraSideLiveryTexture(
      customization.bodyColor,
      customization.secondaryColor,
      customization.sticker || 'ADVAN',
      options.maxAnisotropy,
      true,
    );
    const hoodTex = createSupraHoodTexture(
      customization.bodyColor,
      customization.secondaryColor,
      customization.sticker || 'ADVAN',
      options.maxAnisotropy,
    );

    const sideSkinGeoL = buildPlanarUVSideSkin(
      lowerShape,
      halfL * 0.92,
      -halfL * 0.91,
      yFloor + 0.04,
      yFloor + 0.72,
      true,
    );

    const sideSkinGeoR = buildPlanarUVSideSkin(
      lowerShape,
      halfL * 0.92,
      -halfL * 0.91,
      yFloor + 0.04,
      yFloor + 0.72,
      false,
    );

    const sideMatL = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: sideTexLeft,
      metalness: customization.metallic,
      roughness: Math.max(0.14, customization.roughness),
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const sideMatR = sideMatL.clone();
    sideMatR.map = sideTexRight;

    const sideOffsetX = bodyW * 0.5 + bevelT + 0.004;
    const leftSideMesh = new THREE.Mesh(sideSkinGeoL, sideMatL);
    leftSideMesh.position.x = sideOffsetX;
    chassisGroup.add(leftSideMesh);

    const rightSideMesh = new THREE.Mesh(sideSkinGeoR, sideMatR);
    rightSideMesh.position.x = -sideOffsetX;
    chassisGroup.add(rightSideMesh);

    // Sculpted Curved Supra Hood Skin (GR + MAX ORIDO + Red nose cap + ADVAN)
    const hoodW = bodyW * 0.96;
    const hoodStartZ = halfL * 0.92;
    const hoodEndZ = halfL * 0.16;
    const hoodLen = hoodStartZ - hoodEndZ;
    const hoodGeo = new THREE.PlaneGeometry(hoodW, hoodLen, 10, 14);
    hoodGeo.rotateY(Math.PI);
    hoodGeo.rotateX(Math.PI / 2);
    const hPos = hoodGeo.attributes.position;
    for (let i = 0; i < hPos.count; i++) {
      const lx = hPos.getX(i);
      const lz = hPos.getZ(i); // +hoodLen/2 is front, -hoodLen/2 is rear
      const t = THREE.MathUtils.clamp((lz + hoodLen * 0.5) / hoodLen, 0, 1); // 0=rear, 1=front
      const centerArch = (1 - Math.pow(lx / (hoodW * 0.5), 2)) * 0.045;
      // Match Supra hood elevation profile from windshield cowl down to low nose
      const yCurve =
        yFloor +
        0.695 * (1 - t) +
        0.41 * t +
        Math.sin(t * Math.PI) * 0.085 +
        centerArch;
      hPos.setY(i, yCurve);
    }
    hoodGeo.computeVertexNormals();

    const hoodMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: hoodTex,
      metalness: customization.metallic,
      roughness: Math.max(0.14, customization.roughness),
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const hoodMesh = new THREE.Mesh(hoodGeo, hoodMat);
    hoodMesh.position.set(0, 0, (hoodStartZ + hoodEndZ) * 0.5);
    chassisGroup.add(hoodMesh);

    disposables.push(
      sideTexLeft,
      sideTexRight,
      hoodTex,
      sideSkinGeoL,
      sideSkinGeoR,
      sideMatL,
      sideMatR,
      hoodGeo,
      hoodMat,
    );
  }

  // 3. Compact Rearward GR Supra Fastback Cabin & Double-Bubble Roof
  const cabinW = bodyW * 0.72;
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(halfL * 0.2, yFloor + 0.64);
  cabinShape.lineTo(-halfL * 0.06, yFloor + 1.06); // Raked A-pillar header
  cabinShape.lineTo(-halfL * 0.42, yFloor + 1.05); // Compact Supra roof
  cabinShape.lineTo(-halfL * 0.82, yFloor + 0.69); // Steep fastback rear glass
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: cabinW,
    bevelEnabled: true,
    bevelThickness: 0.038,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  cabinGeo.translate(0, 0, -cabinW * 0.5);
  cabinGeo.rotateY(-Math.PI / 2);
  const cabinMesh = new THREE.Mesh(cabinGeo, canopyGlassMat);
  cabinMesh.castShadow = true;
  chassisGroup.add(cabinMesh);
  disposables.push(cabinGeo);

  // Double-Bubble Roof Skin (Gloss Black on ADVAN Supra)
  const bubbleRoofGeo = new THREE.BoxGeometry(cabinW * 0.42, 0.048, halfL * 0.4);
  for (const side of [-1, 1]) {
    const bubble = new THREE.Mesh(bubbleRoofGeo, bodyShellMat);
    bubble.position.set(side * (cabinW * 0.23), yFloor + 1.08, -halfL * 0.24);
    bubble.castShadow = true;
    chassisGroup.add(bubble);
  }
  disposables.push(bubbleRoofGeo);

  // A-pillar & C-pillar trim
  const aPillarGeo = new THREE.BoxGeometry(0.075, 0.065, halfL * 0.46);
  const cPillarGeo = new THREE.BoxGeometry(0.085, 0.07, halfL * 0.52);
  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(aPillarGeo, bodyShellMat);
    aPillar.position.set(side * (cabinW * 0.48), yFloor + 0.86, halfL * 0.07);
    aPillar.rotation.x = 0.78;
    chassisGroup.add(aPillar);

    const cPillar = new THREE.Mesh(cPillarGeo, bodyShellMat);
    cPillar.position.set(side * (cabinW * 0.49), yFloor + 0.87, -halfL * 0.62);
    cPillar.rotation.x = -0.68;
    chassisGroup.add(cPillar);
  }
  disposables.push(aPillarGeo, cPillarGeo);

  // YOKOHAMA Windshield Sunstrip Banner
  const wsBannerGeo = new THREE.PlaneGeometry(cabinW * 0.88, 0.16);
  const wsBanner = new THREE.Mesh(wsBannerGeo, bannerMat);
  wsBanner.position.set(0, yFloor + 0.99, -halfL * 0.015);
  wsBanner.rotation.x = -0.82;
  chassisGroup.add(wsBanner);
  disposables.push(wsBannerGeo);

  // Visible Interior Roll Cage & Red Steering Wheel Rim
  const cageMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.55 });
  const cageBarGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8);
  for (const side of [-1, 1]) {
    const bar = new THREE.Mesh(cageBarGeo, cageMat);
    bar.position.set(side * (cabinW * 0.33), yFloor + 0.83, -halfL * 0.04);
    bar.rotation.x = 0.72;
    chassisGroup.add(bar);
  }
  const crossBarGeo = new THREE.CylinderGeometry(0.018, 0.018, cabinW * 0.72, 8);
  crossBarGeo.rotateZ(Math.PI / 2);
  const crossBar = new THREE.Mesh(crossBarGeo, cageMat);
  crossBar.position.set(0, yFloor + 0.99, -halfL * 0.14);
  chassisGroup.add(crossBar);

  const steerWheelGeo = new THREE.TorusGeometry(0.11, 0.016, 8, 16);
  const steerWheel = new THREE.Mesh(steerWheelGeo, accentMat);
  steerWheel.position.set(cabinW * 0.22, yFloor + 0.76, halfL * 0.02);
  steerWheel.rotation.x = -0.35;
  chassisGroup.add(steerWheel);
  disposables.push(cageMat, cageBarGeo, crossBarGeo, steerWheelGeo);

  // Side Aero Mirrors & Carbon Side Skirts
  const mirrorArmGeo = new THREE.BoxGeometry(0.14, 0.032, 0.045);
  const mirrorHousingGeo = new THREE.BoxGeometry(0.16, 0.08, 0.13);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(mirrorArmGeo, darkTrimMat);
    arm.position.set(side * (bodyW * 0.5 + 0.06), yFloor + 0.68, halfL * 0.09);
    const housing = new THREE.Mesh(mirrorHousingGeo, bodyShellMat);
    housing.position.set(side * (bodyW * 0.5 + 0.14), yFloor + 0.7, halfL * 0.07);
    chassisGroup.add(arm, housing);
  }
  disposables.push(mirrorArmGeo, mirrorHousingGeo);

  const floorGeo = new THREE.BoxGeometry(totalWidth * 0.94, 0.04, totalLength * 0.88);
  const floorMesh = new THREE.Mesh(floorGeo, carbonMat);
  floorMesh.position.set(0, yFloor, 0);
  floorMesh.receiveShadow = true;
  chassisGroup.add(floorMesh);
  disposables.push(floorGeo);

  const skirtGeo = new THREE.BoxGeometry(0.12, 0.08, totalLength * 0.44);
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(skirtGeo, carbonMat);
    skirt.position.set(side * (halfW * 0.94), yFloor + 0.05, -0.04);
    chassisGroup.add(skirt);
  }
  disposables.push(skirtGeo);

  // 4. Widebody Supra Overfender Wheel Arches (Front lower red cheeks, Rear red quarter flares)
  const archShape = new THREE.Shape();
  const rOut = wheelR + 0.145;
  const rIn = wheelR + 0.032;
  archShape.absarc(0, wheelR, rOut, -0.15, Math.PI + 0.15, false);
  archShape.lineTo(-rOut - 0.08, yFloor);
  archShape.lineTo(-rIn - 0.03, yFloor);
  archShape.absarc(0, wheelR, rIn, Math.PI + 0.05, -0.05, true);
  archShape.lineTo(rOut + 0.08, yFloor);
  archShape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.028,
    bevelSegments: 3,
  });
  archGeo.translate(0, 0, -0.11);
  archGeo.rotateY(-Math.PI / 2);

  const wheelWellGeo = new THREE.CylinderGeometry(rIn, rIn, wheelW + 0.1, 20, 1, false, 0, Math.PI * 1.15);
  wheelWellGeo.rotateZ(Math.PI / 2);
  wheelWellGeo.rotateX(-Math.PI * 0.08);
  const frontVentGeo = new THREE.BoxGeometry(0.05, 0.24, 0.14);
  disposables.push(archGeo, wheelWellGeo, frontVentGeo);

  const wheelPositions: Array<{ x: number; z: number; isFront: boolean; isLeft: boolean }> = [
    { x: halfW * 0.86, z: halfL * 0.56, isFront: true, isLeft: true },
    { x: -halfW * 0.86, z: halfL * 0.56, isFront: true, isLeft: false },
    { x: halfW * 0.87, z: -halfL * 0.57, isFront: false, isLeft: true },
    { x: -halfW * 0.87, z: -halfL * 0.57, isFront: false, isLeft: false },
  ];

  for (const wp of wheelPositions) {
    const flareMat = isAdvanSupra ? accentMat : bodyShellMat;
    const flare = new THREE.Mesh(archGeo, flareMat);
    flare.position.set(wp.x + (wp.isLeft ? 0.055 : -0.055), 0, wp.z);
    flare.castShadow = true;
    chassisGroup.add(flare);

    const well = new THREE.Mesh(wheelWellGeo, darkTrimMat);
    well.position.set(wp.x, wheelR, wp.z);
    chassisGroup.add(well);

    // Supra door-edge aero vent behind front wheel arch
    if (wp.isFront) {
      const vent = new THREE.Mesh(frontVentGeo, darkTrimMat);
      vent.position.set(wp.x + (wp.isLeft ? 0.04 : -0.04), yFloor + 0.34, wp.z - rOut - 0.04);
      chassisGroup.add(vent);
    }
  }

  // 5. Iconic GR Supra Nose Cone + Dual Deep Intake Cheek Ducts + Carbon Splitter & Endplate Fins
  const noseMat = isAdvanSupra ? accentMat : bodyShellMat;

  // Gloss Black Carbon Front Splitter Lip (with upward corner winglets)
  const frontBumperGeo = new THREE.BoxGeometry(totalWidth * 1.03, 0.048, 0.36);
  const frontBumper = new THREE.Mesh(frontBumperGeo, carbonMat);
  frontBumper.position.set(0, yFloor + 0.03, halfL * 0.96);
  frontBumper.castShadow = true;
  chassisGroup.add(frontBumper);
  disposables.push(frontBumperGeo);

  const lipFinGeo = new THREE.BoxGeometry(0.045, 0.16, 0.34);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(lipFinGeo, carbonMat);
    fin.position.set(side * (halfW * 1.01), yFloor + 0.11, halfL * 0.9);
    fin.rotation.z = side * -0.14;
    chassisGroup.add(fin);
  }
  disposables.push(lipFinGeo);

  // Red Supra Front Bumper Valence & Cheek Flares
  const frontCheekGeo = new THREE.BoxGeometry(0.56, 0.25, 0.18);
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(frontCheekGeo, noseMat);
    cheek.position.set(side * 0.64, yFloor + 0.21, halfL * 0.935);
    cheek.rotation.y = side * -0.16;
    chassisGroup.add(cheek);
  }
  disposables.push(frontCheekGeo);

  // Central Protruding Rounded F1 Supra Nose Cone + Silver Emblem
  const noseConeGeo = new THREE.CylinderGeometry(0.14, 0.19, 0.28, 16);
  noseConeGeo.rotateX(Math.PI * 0.42);
  const noseCone = new THREE.Mesh(noseConeGeo, noseMat);
  noseCone.position.set(0, yFloor + 0.29, halfL * 0.975);
  chassisGroup.add(noseCone);

  const emblemGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.02, 16);
  emblemGeo.rotateX(Math.PI / 2);
  const emblemMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.18 });
  const emblem = new THREE.Mesh(emblemGeo, emblemMat);
  emblem.position.set(0, yFloor + 0.38, halfL * 1.01);
  chassisGroup.add(emblem);
  disposables.push(noseConeGeo, emblemGeo, emblemMat);

  // Dual Deep Dark Carbon Intake Ducts flanking the central nose cone
  const intakeDuctGeo = new THREE.BoxGeometry(0.46, 0.18, 0.12);
  for (const side of [-1, 1]) {
    const duct = new THREE.Mesh(intakeDuctGeo, darkTrimMat);
    duct.position.set(side * 0.36, yFloor + 0.18, halfL * 0.965);
    duct.rotation.y = side * -0.12;
    chassisGroup.add(duct);
  }
  disposables.push(intakeDuctGeo);

  // 6. Swept-Back Supra White Multi-LED Headlights (NO yellow lower fogs)
  const headHousingGeo = new THREE.BoxGeometry(0.38, 0.09, 0.16);
  const headLensGeo = new THREE.BoxGeometry(0.34, 0.055, 0.06);
  const drlBarGeo = new THREE.BoxGeometry(0.32, 0.018, 0.05);

  for (const side of [-1, 1]) {
    const bucket = new THREE.Mesh(headHousingGeo, darkTrimMat);
    bucket.position.set(side * 0.58, yFloor + 0.385, halfL * 0.89);
    bucket.rotation.y = side * -0.26;
    bucket.rotation.z = side * 0.12;
    chassisGroup.add(bucket);

    const lens = new THREE.Mesh(headLensGeo, headLightMaterial);
    lens.position.set(side * 0.58, yFloor + 0.39, halfL * 0.93);
    lens.rotation.y = side * -0.26;
    lens.rotation.z = side * 0.12;
    chassisGroup.add(lens);

    const drl = new THREE.Mesh(drlBarGeo, headLightMaterial);
    drl.position.set(side * 0.56, yFloor + 0.355, halfL * 0.935);
    drl.rotation.y = side * -0.26;
    drl.rotation.z = side * 0.12;
    chassisGroup.add(drl);
  }
  disposables.push(headHousingGeo, headLensGeo, drlBarGeo);

  // Rear Sculpted Ducktail Spoiler Lip + Sleek Supra LED Taillights
  const ducktailGeo = new THREE.BoxGeometry(bodyW * 0.88, 0.08, 0.14);
  const ducktail = new THREE.Mesh(ducktailGeo, isAdvanSupra ? accentMat : bodyShellMat);
  ducktail.position.set(0, yFloor + 0.74, -halfL * 0.89);
  ducktail.rotation.x = 0.28;
  chassisGroup.add(ducktail);
  disposables.push(ducktailGeo);

  const tailGeo = new THREE.BoxGeometry(0.44, 0.065, 0.06);
  for (const side of [-1, 1]) {
    const tLight = new THREE.Mesh(tailGeo, tailLightMaterial);
    tLight.position.set(side * 0.58, yFloor + 0.55, -halfL * 0.955);
    tLight.rotation.y = side * 0.1;
    chassisGroup.add(tLight);
  }
  const centralRainLedGeo = new THREE.BoxGeometry(0.12, 0.075, 0.05);
  const centralRainLed = new THREE.Mesh(centralRainLedGeo, tailLightMaterial);
  centralRainLed.position.set(0, yFloor + 0.15, -halfL * 0.965);
  chassisGroup.add(centralRainLed);
  disposables.push(tailGeo, centralRainLedGeo);

  // Volumetric Spotlights & Beams
  const headLightSpots: THREE.SpotLight[] = [];
  const headLightBeams: THREE.Mesh[] = [];
  if (options.withSpotLights) {
    const beamGeo = new THREE.ConeGeometry(1.9, 12.0, 16, 1, true);
    beamGeo.translate(0, -6.0, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(customization.headlightTint),
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(beamGeo, beamMat);

    for (const side of [-0.58, 0.58]) {
      const spot = new THREE.SpotLight(
        new THREE.Color(customization.headlightTint),
        0,
        95,
        Math.PI / 4.8,
        0.55,
        1.35,
      );
      spot.position.set(side, yFloor + 0.39, halfL * 0.94);
      spot.target.position.set(side * 1.4, 0, halfL + 30);
      chassisGroup.add(spot);
      chassisGroup.add(spot.target);
      headLightSpots.push(spot);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(side, yFloor + 0.38, halfL * 0.93);
      beam.visible = false;
      chassisGroup.add(beam);
      headLightBeams.push(beam);
    }
  }

  // 7. Tall Skeletonized Swan-Neck Black GT Wing with Bright Red Endplates
  const rearWing = new THREE.Group();
  const wingBannerMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: wingBannerTex,
    roughness: 0.22,
    metalness: 0.25,
    clearcoat: 0.9,
  });
  disposables.push(wingBannerMat);

  // Cutout skeletonized black swan-neck wing uprights (two angled truss struts per side)
  const strutGeo = new THREE.BoxGeometry(0.036, 0.56, 0.08);
  const crossStrutGeo = new THREE.BoxGeometry(0.032, 0.3, 0.055);
  for (const px of [-0.42, 0.42]) {
    const frontStrut = new THREE.Mesh(strutGeo, darkTrimMat);
    frontStrut.position.set(px, 0.3, 0.05);
    frontStrut.rotation.x = -0.35;
    rearWing.add(frontStrut);

    const rearStrut = new THREE.Mesh(strutGeo, darkTrimMat);
    rearStrut.position.set(px, 0.3, -0.09);
    rearStrut.rotation.x = -0.15;
    rearWing.add(rearStrut);

    const gusset = new THREE.Mesh(crossStrutGeo, darkTrimMat);
    gusset.position.set(px, 0.34, -0.02);
    gusset.rotation.x = 0.72;
    rearWing.add(gusset);
  }

  const mainBladeGeo = new THREE.BoxGeometry(totalWidth * 1.0, 0.045, 0.36);
  const mainBlade = new THREE.Mesh(mainBladeGeo, wingBannerMat);
  mainBlade.position.set(0, 0.58, -0.11);
  mainBlade.rotation.x = 0.14;
  rearWing.add(mainBlade);

  // Bold Red Wing Endplates matching ADVAN Supra reference
  const rEndGeo = new THREE.BoxGeometry(0.042, 0.32, 0.52);
  for (const side of [-1, 1]) {
    const rEnd = new THREE.Mesh(rEndGeo, isAdvanSupra ? accentMat : bodyShellMat);
    rEnd.position.set(side * (totalWidth * 0.5), 0.54, -0.12);
    rearWing.add(rEnd);
  }
  rearWing.position.set(0, yFloor + 0.58, -halfL * 0.89);
  chassisGroup.add(rearWing);
  disposables.push(strutGeo, crossStrutGeo, mainBladeGeo, rEndGeo);

  // Finned Black Rear Carbon Diffuser + Dual Wide Exhausts + Nitro Flame Cones
  const diffuserGeo = new THREE.BoxGeometry(totalWidth * 0.72, 0.18, 0.28);
  const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
  diffuser.position.set(0, yFloor + 0.08, -halfL * 0.94);
  chassisGroup.add(diffuser);
  disposables.push(diffuserGeo);

  const exhaustGeo = new THREE.CylinderGeometry(0.058, 0.064, 0.2, 12);
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.96, roughness: 0.16 });
  const flameGeo = new THREE.ConeGeometry(0.065, 0.55, 10);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
  });
  disposables.push(exhaustGeo, exhaustMat, flameGeo, flameMat);

  const nitroFlames: THREE.Mesh[] = [];
  const exhaustOffsets = spec.category === 'Electric Racing Car' ? [] : [-0.46, 0.46];
  for (const ex of exhaustOffsets) {
    const tip = new THREE.Mesh(exhaustGeo, exhaustMat);
    tip.position.set(ex, yFloor + 0.13, -halfL * 0.95);
    chassisGroup.add(tip);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, yFloor + 0.13, -halfL * 0.95 - 0.28);
    flame.visible = false;
    chassisGroup.add(flame);
    nitroFlames.push(flame);
  }

  // 8. White/Silver 5-Spoke Advan GT Deep-Dish Wheels + Red Calipers
  const tireTreadMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.85, metalness: 0.05 });
  const wheelSideMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: sidewallTex,
    roughness: 0.22,
    metalness: 0.55,
    clearcoat: 0.85,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    map: rotorTex,
    color: 0xcbd5e1,
    metalness: 0.88,
    roughness: 0.28,
  });

  const tireTreadGeo = new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 32, 1, true);
  tireTreadGeo.rotateZ(Math.PI / 2);

  const sideCapGeo = new THREE.CircleGeometry(wheelR, 32);
  const rotorGeo = new THREE.CylinderGeometry(wheelR * 0.54, wheelR * 0.54, 0.05, 18);
  rotorGeo.rotateZ(Math.PI / 2);
  const caliperGeo = new THREE.BoxGeometry(0.08, 0.14, 0.11);

  disposables.push(tireTreadMat, wheelSideMat, rotorMat, tireTreadGeo, sideCapGeo, rotorGeo, caliperGeo);

  const frontLeftSteer = new THREE.Group();
  const frontRightSteer = new THREE.Group();
  const wheelSpinGroups: THREE.Group[] = [];
  const brakeDiscMaterials: THREE.MeshStandardMaterial[] = [];

  for (const wp of wheelPositions) {
    const steerGroup = wp.isFront ? (wp.isLeft ? frontLeftSteer : frontRightSteer) : new THREE.Group();
    steerGroup.position.set(wp.x, wheelR, wp.z);
    root.add(steerGroup);

    const spinGroup = new THREE.Group();
    steerGroup.add(spinGroup);
    wheelSpinGroups.push(spinGroup);

    const tread = new THREE.Mesh(tireTreadGeo, tireTreadMat);
    tread.castShadow = true;
    spinGroup.add(tread);

    const outerCap = new THREE.Mesh(sideCapGeo, wheelSideMat);
    outerCap.position.x = wp.isLeft ? wheelW * 0.5 + 0.002 : -wheelW * 0.5 - 0.002;
    outerCap.rotation.y = wp.isLeft ? Math.PI / 2 : -Math.PI / 2;
    spinGroup.add(outerCap);

    const innerCap = new THREE.Mesh(sideCapGeo, wheelSideMat);
    innerCap.position.x = wp.isLeft ? -wheelW * 0.5 - 0.002 : wheelW * 0.5 + 0.002;
    innerCap.rotation.y = wp.isLeft ? -Math.PI / 2 : Math.PI / 2;
    spinGroup.add(innerCap);

    const discMat = rotorMat.clone();
    disposables.push(discMat);
    brakeDiscMaterials.push(discMat);

    const disc = new THREE.Mesh(rotorGeo, discMat);
    steerGroup.add(disc);

    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(wp.isLeft ? 0.065 : -0.065, 0.04, wp.isFront ? -0.14 : 0.14);
    steerGroup.add(caliper);
  }

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return {
    root,
    chassisGroup,
    frontLeftSteer,
    frontRightSteer,
    wheelSpinGroups,
    brakeDiscMaterials,
    tailLightMaterial,
    headLightMaterial,
    headLightSpots,
    headLightBeams,
    nitroFlames,
    frontBumper,
    rearWing,
    liveryTexture,
    dispose,
  };
}
