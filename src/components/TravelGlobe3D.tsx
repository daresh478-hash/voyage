import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { DestinationInfo } from '../types/travel';

interface TravelGlobe3DProps {
  destinations: DestinationInfo[];
  selectedDestination?: string;
  onSelectDestination: (name: string) => void;
  isDark?: boolean;
}

const ROUTE_PAIRS: Array<[string, string]> = [
  ['Chennai', 'Goa'],
  ['Chennai', 'Bangalore'],
  ['Bangalore', 'Ooty'],
  ['Chennai', 'Pondicherry'],
  ['Mumbai', 'Goa'],
  ['Delhi', 'Mumbai'],
  ['Hyderabad', 'Bangalore'],
  ['Chennai', 'Kerala'],
  ['Chennai', 'Kodaikanal'],
];

function latLngToVec3(lat: number, lng: number, radius: number, target: THREE.Vector3): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  target.set(
    -(radius * Math.sin(phi) * Math.cos(theta)),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
  return target;
}

function createProceduralEarthTexture(isDark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const oceanGrad = ctx.createLinearGradient(0, 0, 0, 512);
  if (isDark) {
    oceanGrad.addColorStop(0, '#09223B');
    oceanGrad.addColorStop(0.5, '#0B3558');
    oceanGrad.addColorStop(1, '#071B2E');
  } else {
    oceanGrad.addColorStop(0, '#0284C7');
    oceanGrad.addColorStop(0.5, '#0EA5E9');
    oceanGrad.addColorStop(1, '#0369A1');
  }
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle latitude/longitude grid lines
  ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Stylized landmass silhouettes (highlighting Asia / India & surrounding continents)
  const drawLand = (points: Array<[number, number]>) => {
    ctx.beginPath();
    points.forEach(([lng, lat], i) => {
      const px = ((lng + 180) / 360) * 1024;
      const py = ((90 - lat) / 180) * 512;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  ctx.fillStyle = isDark ? '#134E5E' : '#F0F9FF';
  ctx.strokeStyle = isDark ? '#2DD4BF' : '#7DD3FC';
  ctx.lineWidth = 1.5;

  // India & South Asia silhouette
  drawLand([
    [68, 24], [73, 35], [79, 34], [88, 28], [97, 28], [94, 21],
    [87, 21], [80, 13], [77.5, 8], [75, 11], [72.5, 19], [68, 23],
  ]);
  // Eurasia
  drawLand([
    [-10, 36], [10, 54], [40, 66], [90, 72], [140, 64], [135, 38],
    [118, 24], [104, 12], [97, 28], [73, 35], [56, 26], [35, 31], [15, 37],
  ]);
  // Africa
  drawLand([
    [-17, 15], [0, 35], [32, 31], [50, 11], [40, -10], [20, -34], [12, -12], [-8, 5],
  ]);
  // Australia
  drawLand([
    [114, -22], [130, -12], [152, -25], [146, -38], [116, -34],
  ]);
  // Americas
  drawLand([
    [-165, 65], [-60, 50], [-80, 25], [-105, 20], [-125, 48],
  ]);
  drawLand([
    [-80, 10], [-35, -6], [-55, -35], [-72, -52], [-80, -5],
  ]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function TravelGlobe3D({
  destinations,
  selectedDestination,
  onSelectDestination,
  isDark = false,
}: TravelGlobe3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectDestination);
  onSelectRef.current = onSelectDestination;

  const [hoveredCity, setHoveredCity] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 440;
    const height = container.clientHeight || 380;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0.35, 0.9, 3.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 1.1);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(4, 3, 5);
    scene.add(keyLight);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const earthTex = createProceduralEarthTexture(isDark);
    earthTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const R = 1.18;
    const sphereGeo = new THREE.SphereGeometry(R, 48, 48);
    const sphereMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      roughness: 0.48,
      metalness: 0.08,
    });
    const globeMesh = new THREE.Mesh(sphereGeo, sphereMat);
    globeGroup.add(globeMesh);

    // Subtle atmosphere halo ring
    const atmosGeo = new THREE.SphereGeometry(R * 1.045, 48, 48);
    const atmosMat = new THREE.MeshBasicMaterial({
      color: isDark ? 0x38bdf8 : 0x06b6d4,
      transparent: true,
      opacity: 0.12,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
    globeGroup.add(atmosMesh);

    // Rotate globe initially to face India (lat ~17N, lng ~78E)
    // With standard sphere UV mapping, lng 78E sits around -1.35 rad Y rotation
    globeGroup.rotation.y = -2.92;
    globeGroup.rotation.x = 0.28;

    const markerGeo = new THREE.SphereGeometry(0.032, 16, 16);
    const hitGeo = new THREE.SphereGeometry(0.085, 10, 10);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const clickables: THREE.Object3D[] = [];
    const cityPositions = new Map<string, THREE.Vector3>();
    const tmpVec = new THREE.Vector3();

    destinations.forEach((dest) => {
      const pos = latLngToVec3(dest.lat, dest.lng, R + 0.018, tmpVec).clone();
      cityPositions.set(dest.name, pos);

      const isSelected = selectedDestination?.toLowerCase() === dest.name.toLowerCase();
      const mat = new THREE.MeshStandardMaterial({
        color: isSelected ? 0x7c3aed : 0x14b8a6,
        emissive: isSelected ? 0x7c3aed : 0x0d9488,
        emissiveIntensity: isSelected ? 1.1 : 0.6,
        roughness: 0.25,
      });
      const pin = new THREE.Mesh(markerGeo, mat);
      pin.position.copy(pos);
      if (isSelected) pin.scale.setScalar(1.45);
      globeGroup.add(pin);

      const hitProxy = new THREE.Mesh(hitGeo, hitMat);
      hitProxy.position.copy(pos);
      hitProxy.userData = { city: dest.name };
      globeGroup.add(hitProxy);
      clickables.push(hitProxy);
    });

    // Animated route arcs & traveling packets
    const pulses: Array<{ curve: THREE.QuadraticBezierCurve3; mesh: THREE.Mesh; offset: number }> = [];
    const pulseGeo = new THREE.SphereGeometry(0.022, 10, 10);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
    const arcMat = new THREE.MeshBasicMaterial({
      color: isDark ? 0x2dd4bf : 0x7c3aed,
      transparent: true,
      opacity: 0.65,
    });

    ROUTE_PAIRS.forEach(([fromName, toName], idx) => {
      const p1 = cityPositions.get(fromName);
      const p2 = cityPositions.get(toName);
      if (!p1 || !p2) return;
      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      const dist = p1.distanceTo(p2);
      mid.normalize().multiplyScalar(R + 0.08 + dist * 0.38);

      const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.006, 6, false);
      const arcMesh = new THREE.Mesh(tubeGeo, arcMat);
      globeGroup.add(arcMesh);

      const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
      globeGroup.add(pulseMesh);
      pulses.push({ curve, mesh: pulseMesh, offset: idx * 0.14 });
    });

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 5.2;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0) {
        const city = hits[0].object.userData.city as string | undefined;
        if (city) onSelectRef.current(city);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = Date.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0) {
        const city = hits[0].object.userData.city as string;
        setHoveredCity(city);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setHoveredCity(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 440;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();
    const _pt = new THREE.Vector3();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      globeGroup.rotation.y += dt * 0.08;
      pulses.forEach((p) => {
        const t = (elapsed * 0.25 + p.offset) % 1;
        p.curve.getPointAt(t, _pt);
        p.mesh.position.copy(_pt);
      });

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      controls.dispose();
      earthTex.dispose();
      sphereGeo.dispose();
      sphereMat.dispose();
      atmosGeo.dispose();
      atmosMat.dispose();
      markerGeo.dispose();
      hitGeo.dispose();
      hitMat.dispose();
      pulseGeo.dispose();
      pulseMat.dispose();
      arcMat.dispose();
      renderer.dispose();
    };
  }, [destinations, selectedDestination, isDark]);

  return (
    <div className="relative w-full h-[320px] sm:h-[380px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-sky-50 via-white to-teal-50/70 dark:from-[#091729] dark:via-[#0B1E34] dark:to-[#0A2233] overflow-hidden">
      <div ref={containerRef} className="w-full h-full" aria-label="Interactive 3D India Travel Route Globe" />
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
        <span className="font-medium px-2.5 py-1 rounded-md bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700">
          {hoveredCity ? `Destination: ${hoveredCity} (Click to explore)` : 'Drag to rotate · Click any hub beacon'}
        </span>
        <span className="font-mono tabular-nums px-2.5 py-1 rounded-md bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700">
          10 Indian Hubs
        </span>
      </div>
    </div>
  );
}
