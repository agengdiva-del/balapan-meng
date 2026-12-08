import * as THREE from 'three';
import { VehicleCategory, VehicleCustomization, VehicleSpec } from '../types/game';
import {
  createBrakeDiscTexture,
  createCarbonWeaveTexture,
  createCarLiveryTexture,
  createContactShadowTexture,
  createKidneyGrilleTexture,
  createMP4XWheelSidewallTexture,
  createRearWingTexture,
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
      return { lenScale: 1.04, widScale: 1.03 };
    default:
      return { lenScale: 1.0, widScale: 1.0 };
  }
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
    customization.bodyKit === 'widebody-gt' || customization.bodyKit === 'endurance-carbon' ? 0.1 : 0;

  const totalLength = 4.86 * scale.lenScale;
  const totalWidth = (2.06 + wideExtra) * scale.widScale;
  const halfL = totalLength * 0.5;
  const halfW = totalWidth * 0.5;
  const bodyW = totalWidth * 0.86;
  const wheelR = 0.36;
  const wheelW = 0.33;
  const yFloor = 0.11;

  const disposables: Array<{ dispose: () => void }> = [];

  // Ground contact shadow plane (bottom-center pivot y = 0.025)
  if (!sharedContactShadowTex) {
    sharedContactShadowTex = createContactShadowTexture();
  }
  const shadowGeo = new THREE.PlaneGeometry(totalWidth * 1.4, totalLength * 1.24);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: sharedContactShadowTex,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);
  disposables.push(shadowGeo, shadowMat);

  // Textures & PBR Materials
  const liveryTexture = createCarLiveryTexture(customization, options.maxAnisotropy);
  const carbonTex = createCarbonWeaveTexture(options.maxAnisotropy);
  const rotorTex = createBrakeDiscTexture(options.maxAnisotropy);
  const kidneyTex = createKidneyGrilleTexture(options.maxAnisotropy);
  const bannerTex = createWindshieldBannerTexture(options.maxAnisotropy);
  const sidewallTex = createMP4XWheelSidewallTexture(
    customization.rimColor,
    customization.rimStyle === 'aero-disc',
    options.maxAnisotropy,
  );
  const wingBannerTex = createRearWingTexture(
    customization.sticker || 'ARJ PRO',
    customization.secondaryColor,
    options.maxAnisotropy,
  );
  disposables.push(liveryTexture, carbonTex, rotorTex, kidneyTex, bannerTex, sidewallTex, wingBannerTex);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: liveryTexture,
    metalness: customization.metallic,
    roughness: customization.roughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.8,
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(customization.secondaryColor),
    metalness: 0.45,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.45,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: carbonTex,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.35,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    roughness: 0.48,
    metalness: 0.25,
  });

  const grilleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: kidneyTex,
    roughness: 0.22,
    metalness: 0.65,
    clearcoat: 0.7,
  });

  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bannerTex,
    roughness: 0.25,
    metalness: 0.2,
  });

  const canopyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    metalness: 0.15,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transmission: options.isSoftwareGl ? 0 : 0.48,
    transparent: true,
    opacity: options.isSoftwareGl ? 0.64 : 0.82,
    ior: 1.52,
    envMapIntensity: 1.9,
  });

  const headLightMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(customization.headlightTint),
    emissive: new THREE.Color(customization.headlightTint),
    emissiveIntensity: 4.0,
    roughness: 0.08,
  });

  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xff1e2d,
    emissive: 0xff1122,
    emissiveIntensity: 2.4,
    roughness: 0.12,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.6,
    roughness: 0.25,
  });

  disposables.push(
    paintMat,
    accentMat,
    carbonMat,
    darkTrimMat,
    grilleMat,
    bannerMat,
    canopyGlassMat,
    headLightMaterial,
    tailLightMaterial,
    caliperMat,
  );

  // 1. Widebody GT3 Coupe Lower Chassis & Sculpted Hood/Decklid Profile
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-halfL * 0.94, yFloor + 0.04);
  lowerShape.lineTo(halfL * 0.94, yFloor + 0.04);
  lowerShape.lineTo(halfL * 0.98, yFloor + 0.34); // Vertical aggressive GT3 nose
  lowerShape.lineTo(halfL * 0.86, yFloor + 0.56); // Nose crest
  lowerShape.lineTo(halfL * 0.28, yFloor + 0.66); // Muscular long hood
  lowerShape.lineTo(-halfL * 0.44, yFloor + 0.68); // Door beltline
  lowerShape.lineTo(-halfL * 0.92, yFloor + 0.64); // Rear quarter deck
  lowerShape.lineTo(-halfL * 0.95, yFloor + 0.18);
  lowerShape.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: bodyW,
    bevelEnabled: true,
    bevelThickness: 0.075,
    bevelSize: 0.055,
    bevelSegments: 4,
  });
  lowerGeo.translate(0, 0, -bodyW * 0.5);
  lowerGeo.rotateY(-Math.PI / 2);
  const lowerMesh = new THREE.Mesh(lowerGeo, paintMat);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  chassisGroup.add(lowerMesh);
  disposables.push(lowerGeo);

  // 2. Coupe Greenhouse Cabin (Windshield + Roofline + Fastback Rear Glass)
  const cabinW = bodyW * 0.74;
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(halfL * 0.3, yFloor + 0.62);
  cabinShape.lineTo(halfL * 0.02, yFloor + 1.07); // Windshield header
  cabinShape.lineTo(-halfL * 0.36, yFloor + 1.06); // Coupe roof
  cabinShape.lineTo(-halfL * 0.78, yFloor + 0.65); // Fastback C-pillar slope
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: cabinW,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  cabinGeo.translate(0, 0, -cabinW * 0.5);
  cabinGeo.rotateY(-Math.PI / 2);
  const cabinMesh = new THREE.Mesh(cabinGeo, canopyGlassMat);
  cabinMesh.castShadow = true;
  chassisGroup.add(cabinMesh);
  disposables.push(cabinGeo);

  // Painted Roof Panel & C-Pillar Arch Skin (White/Blue Motorsport Roof)
  const roofGeo = new THREE.BoxGeometry(cabinW * 0.92, 0.045, halfL * 0.42);
  const roofMesh = new THREE.Mesh(roofGeo, accentMat);
  roofMesh.position.set(0, yFloor + 1.09, -halfL * 0.16);
  roofMesh.castShadow = true;
  chassisGroup.add(roofMesh);
  disposables.push(roofGeo);

  const pillarGeo = new THREE.BoxGeometry(0.08, 0.07, halfL * 0.56);
  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(pillarGeo, paintMat);
    aPillar.position.set(side * (cabinW * 0.49), yFloor + 0.87, halfL * 0.15);
    aPillar.rotation.x = 0.72;
    chassisGroup.add(aPillar);

    const cPillar = new THREE.Mesh(pillarGeo, paintMat);
    cPillar.position.set(side * (cabinW * 0.49), yFloor + 0.86, -halfL * 0.54);
    cPillar.rotation.x = -0.62;
    chassisGroup.add(cPillar);
  }
  disposables.push(pillarGeo);

  // Windshield Top Sunstrip Banner (like GRAN TURISMO banner in photo)
  const wsBannerGeo = new THREE.PlaneGeometry(cabinW * 0.9, 0.17);
  const wsBanner = new THREE.Mesh(wsBannerGeo, bannerMat);
  wsBanner.position.set(0, yFloor + 1.01, halfL * 0.075);
  wsBanner.rotation.x = -0.78;
  chassisGroup.add(wsBanner);
  disposables.push(wsBannerGeo);

  // Internal White Tubular GT3 Roll Cage visible behind windshield
  const cageMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.6 });
  const cageBarGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.55, 8);
  for (const side of [-1, 1]) {
    const bar = new THREE.Mesh(cageBarGeo, cageMat);
    bar.position.set(side * (cabinW * 0.34), yFloor + 0.82, halfL * 0.03);
    bar.rotation.x = 0.68;
    chassisGroup.add(bar);
  }
  const crossBarGeo = new THREE.CylinderGeometry(0.02, 0.02, cabinW * 0.74, 8);
  crossBarGeo.rotateZ(Math.PI / 2);
  const crossBar = new THREE.Mesh(crossBarGeo, cageMat);
  crossBar.position.set(0, yFloor + 1.0, -halfL * 0.05);
  chassisGroup.add(crossBar);
  disposables.push(cageMat, cageBarGeo, crossBarGeo);

  // Roof Whip Antenna
  const antennaGeo = new THREE.CylinderGeometry(0.006, 0.01, 0.26, 6);
  const antenna = new THREE.Mesh(antennaGeo, darkTrimMat);
  antenna.position.set(0, yFloor + 1.22, -halfL * 0.32);
  antenna.rotation.x = -0.2;
  chassisGroup.add(antenna);
  disposables.push(antennaGeo);

  // 3. Carbon Hood Extractors + Fender Louvers + GT3 Side Mirrors + Side Skirts
  const hoodVentGeo = new THREE.BoxGeometry(0.32, 0.03, 0.48);
  for (const side of [-1, 1]) {
    const hv = new THREE.Mesh(hoodVentGeo, carbonMat);
    hv.position.set(side * 0.24, yFloor + 0.64, halfL * 0.54);
    hv.rotation.x = 0.14;
    hv.rotation.y = side * 0.08;
    chassisGroup.add(hv);
  }
  disposables.push(hoodVentGeo);

  // Side Mirrors on A-pillar doors
  const mirrorArmGeo = new THREE.BoxGeometry(0.16, 0.035, 0.05);
  const mirrorHousingGeo = new THREE.BoxGeometry(0.18, 0.09, 0.14);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(mirrorArmGeo, darkTrimMat);
    arm.position.set(side * (bodyW * 0.5 + 0.04), yFloor + 0.7, halfL * 0.18);
    const housing = new THREE.Mesh(mirrorHousingGeo, paintMat);
    housing.position.set(side * (bodyW * 0.5 + 0.13), yFloor + 0.72, halfL * 0.16);
    chassisGroup.add(arm, housing);
  }
  disposables.push(mirrorArmGeo, mirrorHousingGeo);

  // Carbon Floor & Aero Side Skirts
  const floorGeo = new THREE.BoxGeometry(totalWidth * 0.95, 0.04, totalLength * 0.88);
  const floorMesh = new THREE.Mesh(floorGeo, carbonMat);
  floorMesh.position.set(0, yFloor, 0);
  floorMesh.receiveShadow = true;
  chassisGroup.add(floorMesh);
  disposables.push(floorGeo);

  const skirtGeo = new THREE.BoxGeometry(0.12, 0.09, totalLength * 0.44);
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(skirtGeo, carbonMat);
    skirt.position.set(side * (halfW * 0.94), yFloor + 0.06, 0);
    chassisGroup.add(skirt);
  }
  disposables.push(skirtGeo);

  // 4. Muscular Widebody Wheel Arch Flares + Front Fender Louver Vents
  const archShape = new THREE.Shape();
  const rOut = wheelR + 0.15;
  const rIn = wheelR + 0.035;
  archShape.absarc(0, wheelR, rOut, -0.15, Math.PI + 0.15, false);
  archShape.lineTo(-rOut - 0.08, yFloor);
  archShape.lineTo(-rIn - 0.03, yFloor);
  archShape.absarc(0, wheelR, rIn, Math.PI + 0.05, -0.05, true);
  archShape.lineTo(rOut + 0.08, yFloor);
  archShape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  archGeo.translate(0, 0, -0.12);
  archGeo.rotateY(-Math.PI / 2);

  const wheelWellGeo = new THREE.CylinderGeometry(rIn, rIn, wheelW + 0.1, 20, 1, false, 0, Math.PI * 1.15);
  wheelWellGeo.rotateZ(Math.PI / 2);
  wheelWellGeo.rotateX(-Math.PI * 0.08);

  const fenderLouverGeo = new THREE.BoxGeometry(0.16, 0.028, 0.28);
  disposables.push(archGeo, wheelWellGeo, fenderLouverGeo);

  const wheelPositions: Array<{ x: number; z: number; isFront: boolean; isLeft: boolean }> = [
    { x: halfW * 0.86, z: halfL * 0.56, isFront: true, isLeft: true },
    { x: -halfW * 0.86, z: halfL * 0.56, isFront: true, isLeft: false },
    { x: halfW * 0.87, z: -halfL * 0.58, isFront: false, isLeft: true },
    { x: -halfW * 0.87, z: -halfL * 0.58, isFront: false, isLeft: false },
  ];

  for (const wp of wheelPositions) {
    const flare = new THREE.Mesh(archGeo, paintMat);
    flare.position.set(wp.x + (wp.isLeft ? 0.05 : -0.05), 0, wp.z);
    flare.castShadow = true;
    chassisGroup.add(flare);

    const well = new THREE.Mesh(wheelWellGeo, darkTrimMat);
    well.position.set(wp.x, wheelR, wp.z);
    chassisGroup.add(well);

    if (wp.isFront) {
      const louver = new THREE.Mesh(fenderLouverGeo, carbonMat);
      louver.position.set(wp.x * 0.94, yFloor + 0.56, wp.z + 0.06);
      louver.rotation.x = 0.22;
      chassisGroup.add(louver);
    }
  }

  // 5. Iconic BMW M6 GT3 Front Fascia: Twin Kidney Grilles, Carbon Splitter, Dive Canards
  const frontBumperGeo = new THREE.BoxGeometry(totalWidth * 1.02, 0.05, 0.34);
  const frontBumper = new THREE.Mesh(frontBumperGeo, carbonMat);
  frontBumper.position.set(0, yFloor + 0.03, halfL * 0.96);
  frontBumper.castShadow = true;
  chassisGroup.add(frontBumper);
  disposables.push(frontBumperGeo);

  // Lower black bumper intake recess
  const lowerIntakeGeo = new THREE.BoxGeometry(totalWidth * 0.82, 0.24, 0.14);
  const lowerIntake = new THREE.Mesh(lowerIntakeGeo, darkTrimMat);
  lowerIntake.position.set(0, yFloor + 0.18, halfL * 0.965);
  chassisGroup.add(lowerIntake);
  disposables.push(lowerIntakeGeo);

  // Twin Signature Kidney Grilles on nose
  const kidneyGeo = new THREE.BoxGeometry(0.37, 0.2, 0.06);
  for (const side of [-1, 1]) {
    const kidney = new THREE.Mesh(kidneyGeo, grilleMat);
    kidney.position.set(side * 0.215, yFloor + 0.39, halfL * 0.985);
    kidney.rotation.y = side * -0.06;
    chassisGroup.add(kidney);
  }
  disposables.push(kidneyGeo);

  // Circular Nose Roundel Emblem
  const emblemGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.02, 16);
  emblemGeo.rotateX(Math.PI / 2);
  const emblemMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.2 });
  const emblem = new THREE.Mesh(emblemGeo, emblemMat);
  emblem.position.set(0, yFloor + 0.535, halfL * 0.97);
  chassisGroup.add(emblem);
  disposables.push(emblemGeo, emblemMat);

  // Stacked Side Dive-Plane Canards (front bumper outer corners)
  const canardGeo = new THREE.BoxGeometry(0.14, 0.022, 0.28);
  for (const side of [-1, 1]) {
    for (const cy of [yFloor + 0.17, yFloor + 0.28]) {
      const canard = new THREE.Mesh(canardGeo, carbonMat);
      canard.position.set(side * (halfW * 0.96), cy, halfL * 0.9);
      canard.rotation.z = side * -0.18;
      chassisGroup.add(canard);
    }
  }
  disposables.push(canardGeo);

  // 6. Yellow Endurance Headlights + Quad Yellow Lower Fog Lamps + Rear Taillights
  const headHousingGeo = new THREE.BoxGeometry(0.32, 0.11, 0.14);
  const headLensGeo = new THREE.BoxGeometry(0.28, 0.08, 0.05);
  const fogLampGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.04, 14);
  fogLampGeo.rotateX(Math.PI / 2);

  for (const side of [-1, 1]) {
    const bucket = new THREE.Mesh(headHousingGeo, darkTrimMat);
    bucket.position.set(side * 0.64, yFloor + 0.42, halfL * 0.94);
    bucket.rotation.y = side * -0.18;
    chassisGroup.add(bucket);

    const lens = new THREE.Mesh(headLensGeo, headLightMaterial);
    lens.position.set(side * 0.64, yFloor + 0.42, halfL * 0.975);
    lens.rotation.y = side * -0.18;
    chassisGroup.add(lens);

    // Quad lower yellow endurance lamps (2 per side in lower grille)
    for (const fx of [0.56, 0.7]) {
      const fog = new THREE.Mesh(fogLampGeo, headLightMaterial);
      fog.position.set(side * fx, yFloor + 0.17, halfL * 0.99);
      chassisGroup.add(fog);
    }
  }
  disposables.push(headHousingGeo, headLensGeo, fogLampGeo);

  // Rear L-shaped GT3 LED Taillights
  const tailGeo = new THREE.BoxGeometry(0.42, 0.09, 0.06);
  for (const side of [-1, 1]) {
    const tLight = new THREE.Mesh(tailGeo, tailLightMaterial);
    tLight.position.set(side * 0.62, yFloor + 0.52, -halfL * 0.96);
    chassisGroup.add(tLight);
  }
  const centralRainLedGeo = new THREE.BoxGeometry(0.14, 0.08, 0.05);
  const centralRainLed = new THREE.Mesh(centralRainLedGeo, tailLightMaterial);
  centralRainLed.position.set(0, yFloor + 0.16, -halfL * 0.975);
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

    for (const side of [-0.64, 0.64]) {
      const spot = new THREE.SpotLight(
        new THREE.Color(customization.headlightTint),
        0,
        95,
        Math.PI / 4.8,
        0.55,
        1.35,
      );
      spot.position.set(side, yFloor + 0.42, halfL * 0.96);
      spot.target.position.set(side * 1.4, 0, halfL + 30);
      chassisGroup.add(spot);
      chassisGroup.add(spot.target);
      headLightSpots.push(spot);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(side, yFloor + 0.4, halfL * 0.95);
      beam.visible = false;
      chassisGroup.add(beam);
      headLightBeams.push(beam);
    }
  }

  // 7. Tall Pedestal GT3 Rear Wing + Curved Endplates
  const rearWing = new THREE.Group();
  const wingBannerMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: wingBannerTex,
    roughness: 0.22,
    metalness: 0.25,
    clearcoat: 0.9,
  });
  disposables.push(wingBannerMat);

  const pylonGeo = new THREE.BoxGeometry(0.05, 0.56, 0.26);
  for (const px of [-0.46, 0.46]) {
    const pylon = new THREE.Mesh(pylonGeo, darkTrimMat);
    pylon.position.set(px, 0.28, 0);
    pylon.rotation.x = -0.18;
    rearWing.add(pylon);
  }
  const mainBladeGeo = new THREE.BoxGeometry(totalWidth * 0.96, 0.05, 0.38);
  const mainBlade = new THREE.Mesh(mainBladeGeo, wingBannerMat);
  mainBlade.position.set(0, 0.56, -0.06);
  mainBlade.rotation.x = 0.16;
  rearWing.add(mainBlade);

  const rEndGeo = new THREE.BoxGeometry(0.045, 0.38, 0.54);
  for (const side of [-1, 1]) {
    const rEnd = new THREE.Mesh(rEndGeo, paintMat);
    rEnd.position.set(side * (totalWidth * 0.48), 0.54, -0.08);
    rearWing.add(rEnd);
  }
  rearWing.position.set(0, yFloor + 0.54, -halfL * 0.9);
  chassisGroup.add(rearWing);
  disposables.push(pylonGeo, mainBladeGeo, rEndGeo);

  // Rear Diffuser + Twin Titanium Exhausts + Nitro Flame Cones
  const diffuserGeo = new THREE.BoxGeometry(totalWidth * 0.68, 0.18, 0.3);
  const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
  diffuser.position.set(0, yFloor + 0.08, -halfL * 0.95);
  chassisGroup.add(diffuser);
  disposables.push(diffuserGeo);

  const exhaustGeo = new THREE.CylinderGeometry(0.055, 0.06, 0.2, 12);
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
  const exhaustOffsets = spec.category === 'Electric Racing Car' ? [] : [-0.42, 0.42];
  for (const ex of exhaustOffsets) {
    const tip = new THREE.Mesh(exhaustGeo, exhaustMat);
    tip.position.set(ex, yFloor + 0.14, -halfL * 0.96);
    chassisGroup.add(tip);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, yFloor + 0.14, -halfL * 0.96 - 0.28);
    flame.visible = false;
    chassisGroup.add(flame);
    nitroFlames.push(flame);
  }

  // 8. Four GT3 Motorsport Wheels (Yellow Tire Lettering + Twin-Spoke Black Rims + Calipers)
  const tireTreadMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.85, metalness: 0.05 });
  const wheelSideMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: sidewallTex,
    roughness: 0.24,
    metalness: 0.58,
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
    caliper.position.set(wp.isLeft ? 0.06 : -0.06, 0.04, wp.isFront ? -0.14 : 0.14);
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
