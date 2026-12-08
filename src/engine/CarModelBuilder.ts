import * as THREE from 'three';
import { VehicleCategory, VehicleCustomization, VehicleSpec } from '../types/game';
import {
  createBrakeDiscTexture,
  createCarbonWeaveTexture,
  createCarLiveryTexture,
  createContactShadowTexture,
  createMP4XWheelSidewallTexture,
  createRearWingTexture,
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

function getPrototypeScale(category: VehicleCategory): { lenScale: number; widScale: number } {
  switch (category) {
    case 'City Car':
      return { lenScale: 0.92, widScale: 0.94 };
    case 'Touring Car':
    case 'Sports Car':
      return { lenScale: 0.97, widScale: 0.98 };
    case 'Prototype Racing':
    case 'Hypercar':
      return { lenScale: 1.04, widScale: 1.02 };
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

  const scale = getPrototypeScale(spec.category);
  const wideExtra =
    customization.bodyKit === 'widebody-gt' || customization.bodyKit === 'endurance-carbon' ? 0.08 : 0;

  const totalLength = 4.92 * scale.lenScale;
  const totalWidth = (2.12 + wideExtra) * scale.widScale;
  const halfL = totalLength * 0.5;
  const halfW = totalWidth * 0.5;
  const monoW = 0.72 * scale.widScale;
  const wheelR = 0.37;
  const wheelW = 0.34;
  const yFloor = 0.09;

  const disposables: Array<{ dispose: () => void }> = [];

  // Ground contact shadow plane (bottom-center pivot y = 0.025)
  if (!sharedContactShadowTex) {
    sharedContactShadowTex = createContactShadowTexture();
  }
  const shadowGeo = new THREE.PlaneGeometry(totalWidth * 1.42, totalLength * 1.26);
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

  // Textures & PBR Materials
  const liveryTexture = createCarLiveryTexture(customization, options.maxAnisotropy);
  const carbonTex = createCarbonWeaveTexture(options.maxAnisotropy);
  const rotorTex = createBrakeDiscTexture(options.maxAnisotropy);
  const sidewallTex = createMP4XWheelSidewallTexture(
    customization.rimColor,
    customization.rimStyle === 'aero-disc' || customization.rimStyle === '5-spoke',
    options.maxAnisotropy,
  );
  const wingBannerTex = createRearWingTexture(
    customization.sticker || 'MP4-X',
    customization.secondaryColor,
    options.maxAnisotropy,
  );
  disposables.push(liveryTexture, carbonTex, rotorTex, sidewallTex, wingBannerTex);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: liveryTexture,
    metalness: customization.metallic,
    roughness: customization.roughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.75,
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(customization.secondaryColor),
    metalness: 0.65,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.4,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: carbonTex,
    roughness: 0.24,
    metalness: 0.4,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.35,
  });

  // Cyan-tinted closed fighter-jet bubble canopy glass
  const canopyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x164e63,
    metalness: 0.18,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transmission: options.isSoftwareGl ? 0 : 0.42,
    transparent: true,
    opacity: options.isSoftwareGl ? 0.62 : 0.86,
    ior: 1.54,
    envMapIntensity: 1.85,
  });

  const headLightMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(customization.headlightTint),
    emissive: new THREE.Color(customization.headlightTint),
    emissiveIntensity: 3.6,
    roughness: 0.1,
  });

  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xff1e2d,
    emissive: 0xff1122,
    emissiveIntensity: 2.2,
    roughness: 0.12,
  });

  disposables.push(
    paintMat,
    accentMat,
    carbonMat,
    canopyGlassMat,
    headLightMaterial,
    tailLightMaterial,
  );

  // 1. Narrow Central Monocoque Fuselage (Needle nose to dorsal engine spine)
  const monoShape = new THREE.Shape();
  monoShape.moveTo(-halfL * 0.88, yFloor + 0.04);
  monoShape.lineTo(halfL * 0.96, yFloor + 0.12);
  monoShape.lineTo(halfL * 0.98, yFloor + 0.21); // Needle nose tip
  monoShape.lineTo(halfL * 0.44, yFloor + 0.36); // Front bulkhead
  monoShape.lineTo(halfL * 0.12, yFloor + 0.68); // Cockpit arch peak
  monoShape.lineTo(-halfL * 0.28, yFloor + 0.72); // Dorsal roll hoop / airbox
  monoShape.lineTo(-halfL * 0.78, yFloor + 0.44); // Tapered engine cover
  monoShape.lineTo(-halfL * 0.92, yFloor + 0.24);
  monoShape.closePath();

  const monoGeo = new THREE.ExtrudeGeometry(monoShape, {
    depth: monoW,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 4,
  });
  monoGeo.translate(0, 0, -monoW * 0.5);
  monoGeo.rotateY(-Math.PI / 2);
  const monoMesh = new THREE.Mesh(monoGeo, paintMat);
  monoMesh.castShadow = true;
  monoMesh.receiveShadow = true;
  chassisGroup.add(monoMesh);
  disposables.push(monoGeo);

  // Crimson/Accent Aero Stripe along Nose Cone & Spine (MP4-X signature red line)
  const stripeShape = new THREE.Shape();
  stripeShape.moveTo(halfL * 0.99, yFloor + 0.18);
  stripeShape.lineTo(halfL * 0.99, yFloor + 0.235);
  stripeShape.lineTo(halfL * 0.42, yFloor + 0.39);
  stripeShape.lineTo(-halfL * 0.3, yFloor + 0.75);
  stripeShape.lineTo(-halfL * 0.72, yFloor + 0.51);
  stripeShape.lineTo(-halfL * 0.72, yFloor + 0.47);
  stripeShape.lineTo(-halfL * 0.3, yFloor + 0.71);
  stripeShape.lineTo(halfL * 0.42, yFloor + 0.35);
  stripeShape.closePath();

  const stripeGeo = new THREE.ExtrudeGeometry(stripeShape, {
    depth: 0.14,
    bevelEnabled: false,
  });
  stripeGeo.translate(0, 0, -0.07);
  stripeGeo.rotateY(-Math.PI / 2);
  const stripeMesh = new THREE.Mesh(stripeGeo, accentMat);
  chassisGroup.add(stripeMesh);
  disposables.push(stripeGeo);

  // 2. Closed Fighter-Jet Bubble Canopy (Teardrop tinted cyan-blue glass)
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(halfL * 0.46, yFloor + 0.34);
  canopyShape.quadraticCurveTo(halfL * 0.16, yFloor + 0.84, -halfL * 0.22, yFloor + 0.74);
  canopyShape.lineTo(-halfL * 0.44, yFloor + 0.56);
  canopyShape.lineTo(-halfL * 0.44, yFloor + 0.42);
  canopyShape.lineTo(halfL * 0.46, yFloor + 0.31);
  canopyShape.closePath();

  const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: monoW * 0.82,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 4,
  });
  canopyGeo.translate(0, 0, -(monoW * 0.82) * 0.5);
  canopyGeo.rotateY(-Math.PI / 2);
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyGlassMat);
  chassisGroup.add(canopyMesh);
  disposables.push(canopyGeo);

  // Nose Pitot Antenna + Roof Camera Pod
  const antennaGeo = new THREE.CylinderGeometry(0.008, 0.012, 0.28, 6);
  const antenna = new THREE.Mesh(antennaGeo, carbonMat);
  antenna.position.set(0, yFloor + 0.42, halfL * 0.6);
  chassisGroup.add(antenna);
  disposables.push(antennaGeo);

  // 3. Multi-Element F1 Front Wing + Endplates (frontBumper)
  const frontBumperGeo = new THREE.BoxGeometry(totalWidth * 0.98, 0.045, 0.56);
  const frontBumper = new THREE.Mesh(frontBumperGeo, carbonMat);
  frontBumper.position.set(0, yFloor + 0.03, halfL * 0.86);
  frontBumper.castShadow = true;
  chassisGroup.add(frontBumper);
  disposables.push(frontBumperGeo);

  // Upper front wing cascade flaps + endplates
  const frontFlapGeo = new THREE.BoxGeometry(totalWidth * 0.94, 0.035, 0.24);
  const frontFlap = new THREE.Mesh(frontFlapGeo, paintMat);
  frontFlap.position.set(0, yFloor + 0.11, halfL * 0.8);
  frontFlap.rotation.x = 0.18;
  chassisGroup.add(frontFlap);
  disposables.push(frontFlapGeo);

  const fEndGeo = new THREE.BoxGeometry(0.04, 0.22, 0.62);
  for (const side of [-1, 1]) {
    const fEnd = new THREE.Mesh(fEndGeo, carbonMat);
    fEnd.position.set(side * (halfW * 0.96), yFloor + 0.12, halfL * 0.85);
    chassisGroup.add(fEnd);
  }
  disposables.push(fEndGeo);

  // 4. Sculpted Aerodynamic Sidepods & Venturi Floor
  const floorGeo = new THREE.BoxGeometry(totalWidth * 0.9, 0.04, totalLength * 0.64);
  const floorMesh = new THREE.Mesh(floorGeo, carbonMat);
  floorMesh.position.set(0, yFloor, -0.08);
  floorMesh.receiveShadow = true;
  chassisGroup.add(floorMesh);
  disposables.push(floorGeo);

  const sidepodShape = new THREE.Shape();
  sidepodShape.moveTo(-halfL * 0.48, yFloor + 0.04);
  sidepodShape.lineTo(halfL * 0.26, yFloor + 0.04);
  sidepodShape.lineTo(halfL * 0.22, yFloor + 0.36);
  sidepodShape.quadraticCurveTo(0, yFloor + 0.44, -halfL * 0.44, yFloor + 0.32);
  sidepodShape.closePath();

  const sidepodGeo = new THREE.ExtrudeGeometry(sidepodShape, {
    depth: 0.38,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  sidepodGeo.translate(0, 0, -0.19);
  sidepodGeo.rotateY(-Math.PI / 2);
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(sidepodGeo, paintMat);
    pod.position.set(side * (monoW * 0.62), 0, 0);
    pod.castShadow = true;
    chassisGroup.add(pod);
  }
  disposables.push(sidepodGeo);

  // 5. Shrouded Aerodynamic Wheel Fairing Pods (4 Corners - Iconic MP4-X Look)
  const archShape = new THREE.Shape();
  const rOut = wheelR + 0.13;
  const rIn = wheelR + 0.04;
  // Outer arch curve hugging wheel top, front, and rear
  archShape.absarc(0, wheelR, rOut, -0.22, Math.PI + 0.22, false);
  archShape.lineTo(-rOut - 0.12, yFloor);
  archShape.lineTo(-rIn - 0.04, yFloor);
  archShape.absarc(0, wheelR, rIn, Math.PI + 0.1, -0.1, true);
  archShape.lineTo(rOut + 0.12, yFloor);
  archShape.closePath();

  const podArchGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: wheelW + 0.14,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  podArchGeo.translate(0, 0, -(wheelW + 0.14) * 0.5);
  podArchGeo.rotateY(-Math.PI / 2);
  disposables.push(podArchGeo);

  // Inner fender shroud wall so pods look enclosed from the cockpit angle
  const shroudWallGeo = new THREE.CylinderGeometry(rOut * 0.96, rOut * 0.96, 0.05, 24, 1, false, 0, Math.PI * 1.15);
  shroudWallGeo.rotateZ(Math.PI / 2);
  shroudWallGeo.rotateX(-Math.PI * 0.08);
  disposables.push(shroudWallGeo);

  // 6. Exposed Carbon Suspension Wishbones (A-Arms)
  const wishboneGeo = new THREE.BoxGeometry(0.62, 0.03, 0.08);
  disposables.push(wishboneGeo);

  const wheelPositions: Array<{ x: number; z: number; isFront: boolean; isLeft: boolean }> = [
    { x: halfW * 0.85, z: halfL * 0.56, isFront: true, isLeft: true },
    { x: -halfW * 0.85, z: halfL * 0.56, isFront: true, isLeft: false },
    { x: halfW * 0.86, z: -halfL * 0.58, isFront: false, isLeft: true },
    { x: -halfW * 0.86, z: -halfL * 0.58, isFront: false, isLeft: false },
  ];

  for (const wp of wheelPositions) {
    // Shrouded aero pod housing
    const podArch = new THREE.Mesh(podArchGeo, paintMat);
    podArch.position.set(wp.x, 0, wp.z);
    podArch.castShadow = true;
    chassisGroup.add(podArch);

    // Inner pod aero wall (toward monocoque)
    const innerWall = new THREE.Mesh(shroudWallGeo, carbonMat);
    innerWall.position.set(wp.x + (wp.isLeft ? -wheelW * 0.58 : wheelW * 0.58), wheelR, wp.z);
    chassisGroup.add(innerWall);

    // Upper & lower exposed suspension wishbones bridging monocoque to wheel pod
    const sign = wp.isLeft ? 1 : -1;
    for (const wy of [wheelR + 0.11, wheelR - 0.12]) {
      const armF = new THREE.Mesh(wishboneGeo, carbonMat);
      armF.position.set(sign * (monoW * 0.5 + 0.25), wy, wp.z + 0.12);
      armF.rotation.y = sign * 0.22;
      const armR = new THREE.Mesh(wishboneGeo, carbonMat);
      armR.position.set(sign * (monoW * 0.5 + 0.25), wy, wp.z - 0.12);
      armR.rotation.y = -sign * 0.22;
      chassisGroup.add(armF, armR);
    }
  }

  // 7. Wide Dual-Plane Rear Wing with White Sponsor Lettering + Endplates
  const rearWing = new THREE.Group();
  const wingBannerMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: wingBannerTex,
    roughness: 0.22,
    metalness: 0.25,
    clearcoat: 0.9,
  });
  disposables.push(wingBannerMat);

  const pylonGeo = new THREE.BoxGeometry(0.05, 0.54, 0.3);
  for (const px of [-0.26, 0.26]) {
    const pylon = new THREE.Mesh(pylonGeo, carbonMat);
    pylon.position.set(px, 0.26, 0);
    rearWing.add(pylon);
  }
  const mainBladeGeo = new THREE.BoxGeometry(totalWidth * 0.9, 0.05, 0.42);
  const mainBlade = new THREE.Mesh(mainBladeGeo, wingBannerMat);
  mainBlade.position.set(0, 0.54, -0.05);
  mainBlade.rotation.x = 0.14;
  rearWing.add(mainBlade);

  const upperFlapGeo = new THREE.BoxGeometry(totalWidth * 0.88, 0.04, 0.22);
  const upperFlap = new THREE.Mesh(upperFlapGeo, wingBannerMat);
  upperFlap.position.set(0, 0.65, -0.18);
  upperFlap.rotation.x = 0.38;
  rearWing.add(upperFlap);

  const rEndGeo = new THREE.BoxGeometry(0.04, 0.46, 0.58);
  for (const side of [-1, 1]) {
    const rEnd = new THREE.Mesh(rEndGeo, paintMat);
    rEnd.position.set(side * (totalWidth * 0.45), 0.5, -0.08);
    rearWing.add(rEnd);
  }
  rearWing.position.set(0, yFloor + 0.24, -halfL * 0.86);
  chassisGroup.add(rearWing);
  disposables.push(pylonGeo, mainBladeGeo, upperFlapGeo, rEndGeo);

  // Rear Diffuser + Exhausts + Nitro Flame Cones
  const diffuserGeo = new THREE.BoxGeometry(totalWidth * 0.58, 0.18, 0.34);
  const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
  diffuser.position.set(0, yFloor + 0.05, -halfL * 0.92);
  chassisGroup.add(diffuser);
  disposables.push(diffuserGeo);

  const exhaustGeo = new THREE.CylinderGeometry(0.055, 0.06, 0.22, 12);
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
  const exhaustOffsets = spec.category === 'Electric Racing Car' ? [] : [-0.14, 0.14];
  for (const ex of exhaustOffsets) {
    const tip = new THREE.Mesh(exhaustGeo, exhaustMat);
    tip.position.set(ex, yFloor + 0.26, -halfL * 0.92);
    chassisGroup.add(tip);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, yFloor + 0.26, -halfL * 0.92 - 0.28);
    flame.visible = false;
    chassisGroup.add(flame);
    nitroFlames.push(flame);
  }

  // 8. LED Headlights on Front Pods + Rear Rain/Brake Lights + Volumetric Beams
  const headGeo = new THREE.BoxGeometry(0.24, 0.045, 0.12);
  for (const side of [-1, 1]) {
    const hMesh = new THREE.Mesh(headGeo, headLightMaterial);
    hMesh.position.set(side * (halfW * 0.85), yFloor + 0.3, halfL * 0.56 + wheelR + 0.06);
    chassisGroup.add(hMesh);
  }
  disposables.push(headGeo);

  const tailGeo = new THREE.BoxGeometry(0.22, 0.12, 0.06);
  const centralRainLed = new THREE.Mesh(tailGeo, tailLightMaterial);
  centralRainLed.position.set(0, yFloor + 0.22, -halfL * 0.95);
  chassisGroup.add(centralRainLed);

  const podTailGeo = new THREE.BoxGeometry(0.24, 0.06, 0.06);
  for (const side of [-1, 1]) {
    const pTail = new THREE.Mesh(podTailGeo, tailLightMaterial);
    pTail.position.set(side * (halfW * 0.86), yFloor + 0.34, -halfL * 0.58 - wheelR - 0.04);
    chassisGroup.add(pTail);
  }
  disposables.push(tailGeo, podTailGeo);

  const headLightSpots: THREE.SpotLight[] = [];
  const headLightBeams: THREE.Mesh[] = [];
  if (options.withSpotLights) {
    const beamGeo = new THREE.ConeGeometry(1.9, 12.0, 16, 1, true);
    beamGeo.translate(0, -6.0, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(customization.headlightTint),
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(beamGeo, beamMat);

    for (const side of [-0.75, 0.75]) {
      const spot = new THREE.SpotLight(
        new THREE.Color(customization.headlightTint),
        0,
        95,
        Math.PI / 4.8,
        0.55,
        1.35,
      );
      spot.position.set(side, yFloor + 0.34, halfL * 0.88);
      spot.target.position.set(side * 1.4, 0, halfL + 30);
      chassisGroup.add(spot);
      chassisGroup.add(spot.target);
      headLightSpots.push(spot);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(side, yFloor + 0.3, halfL * 0.86);
      beam.visible = false;
      chassisGroup.add(beam);
      headLightBeams.push(beam);
    }
  }

  // 9. Four MP4-X Wheels (Tread Cylinder + P-ZERO Yellow & Cyan Sidewall Aero Discs)
  const tireTreadMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.84, metalness: 0.06 });
  const wheelSideMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: sidewallTex,
    roughness: 0.25,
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
  const rotorGeo = new THREE.CylinderGeometry(wheelR * 0.5, wheelR * 0.5, 0.05, 18);
  rotorGeo.rotateZ(Math.PI / 2);

  disposables.push(tireTreadMat, wheelSideMat, rotorMat, tireTreadGeo, sideCapGeo, rotorGeo);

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

    // Tire tread
    const tread = new THREE.Mesh(tireTreadGeo, tireTreadMat);
    tread.castShadow = true;
    spinGroup.add(tread);

    // Outer & inner P-ZERO / Cyan Ring / Carbon Aero Cover faces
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
