import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TimeOfDay, WeatherType } from '../types/game';

export interface WeatherLightingRig {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  skyMesh: THREE.Mesh;
  rainPoints: THREE.LineSegments;
  update: (
    dt: number,
    elapsed: number,
    weather: WeatherType,
    timeOfDay: TimeOfDay,
    focusPos: THREE.Vector3,
    roadMaterial?: THREE.MeshStandardMaterial,
  ) => { nightAmount: number; weatherLabel: string; timeLabel: string };
  dispose: () => void;
}

export function detectSoftwareWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export function setupStudioEnvironment(renderer: THREE.WebGLRenderer, scene: THREE.Scene): THREE.Texture {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.55;
  pmremGenerator.dispose();
  return envTex;
}

export function createWeatherLightingRig(scene: THREE.Scene, isSoftwareGl: boolean): WeatherLightingRig {
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Hemisphere Light (sky/ground gradient)
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x334155, 0.58);
  scene.add(hemiLight);

  // 2. Key Sun / Moon Directional Light (follows focus car for crisp shadows)
  const sunLight = new THREE.DirectionalLight(0xfff1dc, 1.45);
  sunLight.position.set(45, 70, 35);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  const d = 52;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 220;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // 3. Procedural Sky Dome Shader with Drifting Volumetric Clouds & Stars
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x0f3b73) },
    uHorizonColor: { value: new THREE.Color(0x9ec5e8) },
    uSunColor: { value: new THREE.Color(0xffe8b8) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.3).normalize() },
    uNightFactor: { value: 0.0 },
    uCloudCover: { value: 0.45 },
    uTime: { value: 0.0 },
  };
  const skyGeo = new THREE.SphereGeometry(1400, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uNightFactor;
      uniform float uCloudCover;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i + vec2(0.0, 0.0)), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.52));
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunDot, 64.0) * (0.6 - uNightFactor * 0.4);
        col += uSunColor * pow(sunDot, 5.0) * 0.14 * (1.0 - uNightFactor * 0.72);

        // Drifting clouds projected onto upper sky dome
        if (dir.y > 0.03) {
          vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.4 + vec2(uTime * 0.015, uTime * 0.008);
          float c = fbm(cloudUv);
          float density = smoothstep(0.48 - uCloudCover * 0.22, 0.85, c) * smoothstep(0.03, 0.25, dir.y);
          vec3 cloudLit = mix(vec3(0.86, 0.89, 0.94), uSunColor * 0.92, pow(sunDot, 2.0) * 0.45);
          cloudLit = mix(cloudLit, vec3(0.14, 0.19, 0.28), uNightFactor * 0.85);
          col = mix(col, cloudLit, density * 0.58);
        }

        if (uNightFactor > 0.2 && dir.y > 0.06) {
          float s = hash(floor(dir * 280.0));
          if (s > 0.9965) {
            col += vec3(0.9, 0.95, 1.0) * uNightFactor * 0.95;
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);
  disposables.push(skyGeo, skyMat);

  // 4. Real-time Rain Streak Particles (LineSegments around camera)
  const dropCount = isSoftwareGl ? 320 : 950;
  const rainPos = new Float32Array(dropCount * 6);
  for (let i = 0; i < dropCount; i++) {
    const rx = (Math.random() - 0.5) * 90;
    const ry = Math.random() * 40;
    const rz = (Math.random() - 0.5) * 90;
    rainPos[i * 6 + 0] = rx;
    rainPos[i * 6 + 1] = ry;
    rainPos[i * 6 + 2] = rz;
    rainPos[i * 6 + 3] = rx - 0.15;
    rainPos[i * 6 + 4] = ry - 1.45;
    rainPos[i * 6 + 5] = rz - 0.35;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcbd5e1,
    transparent: true,
    opacity: 0.48,
  });
  const rainPoints = new THREE.LineSegments(rainGeo, rainMat);
  rainPoints.visible = false;
  rainPoints.frustumCulled = false;
  scene.add(rainPoints);
  disposables.push(rainGeo, rainMat);

  // Matched Horizon Fog
  const fogColor = new THREE.Color(0x9ec5e8);
  scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.0018);

  const _topC = new THREE.Color();
  const _horC = new THREE.Color();
  const _sunC = new THREE.Color();
  const _hemiSky = new THREE.Color();
  const _hemiGnd = new THREE.Color();

  const update = (
    dt: number,
    elapsed: number,
    weather: WeatherType,
    timeOfDay: TimeOfDay,
    focusPos: THREE.Vector3,
    roadMaterial?: THREE.MeshStandardMaterial,
  ) => {
    // Compute normalized solar angle
    let cycleAngle = 0.65;
    let timeLabel = 'Siang';
    if (timeOfDay === 'dawn') {
      cycleAngle = 0.16;
      timeLabel = 'Fajar';
    } else if (timeOfDay === 'noon') {
      cycleAngle = 0.95;
      timeLabel = 'Siang Terik';
    } else if (timeOfDay === 'sunset') {
      cycleAngle = 0.1;
      timeLabel = 'Senja Emas';
    } else if (timeOfDay === 'night') {
      cycleAngle = -0.35;
      timeLabel = 'Malam Kota';
    } else {
      // Real-time continuous day-night cycle (60s full loop)
      const phase = (elapsed * 0.1) % (Math.PI * 2);
      cycleAngle = Math.sin(phase);
      if (cycleAngle < -0.15) timeLabel = 'Siklus: Malam';
      else if (cycleAngle < 0.25) timeLabel = 'Siklus: Senja/Fajar';
      else timeLabel = 'Siklus: Siang';
    }

    const nightAmount = THREE.MathUtils.clamp((-cycleAngle + 0.15) * 1.4, 0, 1);
    const sunsetAmount = THREE.MathUtils.clamp(1 - Math.abs(cycleAngle - 0.12) * 3.5, 0, 1);

    // Sky & Light colors
    if (nightAmount > 0.6) {
      _topC.setHex(0x040712);
      _horC.setHex(0x0f1a2e);
      _sunC.setHex(0x7dd3fc);
      _hemiSky.setHex(0x1e3a5f);
      _hemiGnd.setHex(0x090d16);
      sunLight.intensity = 0.62;
      hemiLight.intensity = 0.45;
    } else if (sunsetAmount > 0.35) {
      _topC.setHex(0x1d3557).lerp(new THREE.Color(0x0f172a), nightAmount);
      _horC.setHex(0xd97742).lerp(new THREE.Color(0xe5a97c), 0.35);
      _sunC.setHex(0xffb570);
      _hemiSky.setHex(0xd99262);
      _hemiGnd.setHex(0x27272a);
      sunLight.intensity = 1.35;
      hemiLight.intensity = 0.56;
    } else {
      _topC.setHex(0x1a5c9e);
      _horC.setHex(0x8fb8de);
      _sunC.setHex(0xfff1dc);
      _hemiSky.setHex(0x9bc7ef);
      _hemiGnd.setHex(0x3b424d);
      sunLight.intensity = 1.55;
      hemiLight.intensity = 0.62;
    }

    // Weather adjustments
    let weatherLabel = 'Cerah';
    let fogDensity = 0.0017;
    if (weather === 'rain') {
      weatherLabel = 'Hujan';
      _topC.lerp(new THREE.Color(0x263140), 0.62);
      _horC.lerp(new THREE.Color(0x475569), 0.65);
      sunLight.intensity *= 0.65;
      fogDensity = 0.0032;
    } else if (weather === 'storm') {
      weatherLabel = 'Badai Petir';
      _topC.lerp(new THREE.Color(0x111827), 0.78);
      _horC.lerp(new THREE.Color(0x334155), 0.78);
      sunLight.intensity *= 0.45;
      fogDensity = 0.0048;
      // Occasional subtle lightning flash
      if (Math.sin(elapsed * 19.7) > 0.992) {
        sunLight.intensity += 2.6;
      }
    } else if (weather === 'fog') {
      weatherLabel = 'Berkabut';
      _topC.lerp(new THREE.Color(0x94a3b8), 0.65);
      _horC.lerp(new THREE.Color(0xcbd5e1), 0.72);
      sunLight.intensity *= 0.6;
      fogDensity = 0.0072;
    }

    skyUniforms.uTopColor.value.copy(_topC);
    skyUniforms.uHorizonColor.value.copy(_horC);
    skyUniforms.uSunColor.value.copy(_sunC);
    skyUniforms.uNightFactor.value = nightAmount;
    skyUniforms.uTime.value = elapsed;
    skyUniforms.uCloudCover.value = weather === 'clear' ? 0.38 : 0.88;

    const sunY = Math.max(0.18, Math.abs(cycleAngle)) * 85;
    const sunX = Math.cos(elapsed * 0.05) * 60;
    sunLight.position.set(focusPos.x + sunX, focusPos.y + sunY, focusPos.z + 45);
    sunLight.target.position.copy(focusPos);
    sunLight.target.updateMatrixWorld();
    sunLight.color.copy(_sunC);
    skyUniforms.uSunDir.value.set(sunX, sunY, 45).normalize();

    hemiLight.color.copy(_hemiSky);
    hemiLight.groundColor.copy(_hemiGnd);

    skyMesh.position.copy(focusPos);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(_horC);
      scene.fog.density = fogDensity;
    }
    scene.background = _horC;

    // Polished & wet road specular reflection adjustment
    if (roadMaterial) {
      const targetRough = weather === 'rain' || weather === 'storm' ? 0.28 : 0.66;
      const targetEnv = weather === 'rain' || weather === 'storm' ? 1.05 : 0.52;
      roadMaterial.roughness = THREE.MathUtils.damp(roadMaterial.roughness, targetRough, 3, dt);
      roadMaterial.envMapIntensity = THREE.MathUtils.damp(roadMaterial.envMapIntensity, targetEnv, 3, dt);
    }

    // Rain particle update
    const showRain = weather === 'rain' || weather === 'storm';
    rainPoints.visible = showRain;
    if (showRain) {
      rainPoints.position.set(focusPos.x, focusPos.y, focusPos.z);
      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const fallSpeed = weather === 'storm' ? 58 : 38;
      for (let i = 0; i < dropCount; i++) {
        let y0 = posAttr.getY(i * 2) - fallSpeed * dt;
        if (y0 < -2) y0 += 40;
        posAttr.setY(i * 2, y0);
        posAttr.setY(i * 2 + 1, y0 - 1.5);
      }
      posAttr.needsUpdate = true;
    }

    return { nightAmount, weatherLabel, timeLabel };
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
    scene.remove(hemiLight, sunLight, sunLight.target, skyMesh, rainPoints);
  };

  return { sunLight, hemiLight, skyMesh, rainPoints, update, dispose };
}
