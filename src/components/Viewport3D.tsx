import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera3DMode,
  DetectedRoom,
  FloorPlan,
  SelectionTarget,
} from '../types/planner';
import { FLOOR_MATERIALS, WALL_MATERIALS } from '../data/catalog';
import { clamp, dist, projectPointOnSegment } from '../utils/geometry';
import { getFloorTexture, getWallTexture } from '../utils/textures3d';
import { createFurnitureMesh3D } from '../utils/furniture3d';

export interface Viewport3DHandle {
  exportPng: () => void;
  setCameraMode: (mode: Camera3DMode) => void;
}

interface Viewport3DProps {
  plan: FloorPlan;
  rooms: DetectedRoom[];
  cameraMode: Camera3DMode;
  selection: SelectionTarget;
  onSelect: (sel: SelectionTarget) => void;
  onCameraModeChange: (mode: Camera3DMode) => void;
}

// Reusable scratch vectors (zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _camTargetTarget = new THREE.Vector3();
const _camPosTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export const Viewport3D = forwardRef<Viewport3DHandle, Viewport3DProps>(
  function Viewport3D(
    { plan, rooms, cameraMode, selection, onSelect, onCameraModeChange },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const planRef = useRef(plan);
    const roomsRef = useRef(rooms);
    const selectionRef = useRef(selection);
    const cameraModeRef = useRef(cameraMode);
    const onSelectRef = useRef(onSelect);
    const touchMoveRef = useRef<{ forward: number; strafe: number }>({
      forward: 0,
      strafe: 0,
    });
    planRef.current = plan;
    roomsRef.current = rooms;
    selectionRef.current = selection;
    cameraModeRef.current = cameraMode;
    onSelectRef.current = onSelect;

    // Imperative hooks stored in ref
    const engineRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      planGroup: THREE.Group;
      rebuildScene: () => void;
      applyCameraPreset: (mode: Camera3DMode) => void;
      requestRender: () => void;
    } | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        exportPng: () => {
          const eng = engineRef.current;
          if (!eng) return;
          eng.renderer.render(eng.scene, eng.camera);
          const link = document.createElement('a');
          link.download = `${planRef.current.projectName.replace(/\s+/g, '_') || 'plan'}_3D.png`;
          link.href = eng.renderer.domElement.toDataURL('image/png');
          link.click();
        },
        setCameraMode: (mode: Camera3DMode) => {
          onCameraModeChange(mode);
          engineRef.current?.applyCameraPreset(mode);
        },
      }),
      [onCameraModeChange]
    );

    // Initialize WebGLRenderer & Scene once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
      renderer.domElement.style.touchAction = 'none';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#EEF2F6');
      scene.fog = new THREE.Fog('#EEF2F6', 18, 48);

      // Mandatory RoomEnvironment PBR reflections
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();

      // Studio / Architectural Lighting Rig
      const hemi = new THREE.HemisphereLight('#F0F7FF', '#CBD5E1', 0.85);
      hemi.position.set(0, 20, 0);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight('#FFF6EB', 1.75);
      keyLight.position.set(9, 14, 10);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 42;
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 14;
      keyLight.shadow.camera.bottom = -14;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight('#E0F2FE', 0.55);
      fillLight.position.set(-10, 8, -8);
      scene.add(fillLight);

      // Architectural ground plane outside rooms
      const groundGeo = new THREE.PlaneGeometry(80, 80);
      groundGeo.rotateX(-Math.PI / 2);
      const groundMat = new THREE.MeshStandardMaterial({
        color: '#E5EAF0',
        roughness: 0.92,
        metalness: 0.0,
      });
      const groundMesh = new THREE.Mesh(groundGeo, groundMat);
      groundMesh.position.y = -0.02;
      groundMesh.receiveShadow = true;
      scene.add(groundMesh);

      const gridHelper = new THREE.GridHelper(40, 40, '#CBD5E1', '#D9E0E8');
      gridHelper.position.y = -0.012;
      scene.add(gridHelper);

      const planGroup = new THREE.Group();
      scene.add(planGroup);

      const camera = new THREE.PerspectiveCamera(
        50,
        (container.clientWidth || 800) / (container.clientHeight || 600),
        0.08,
        120
      );
      camera.position.set(0, 8.5, 9.5);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 1.5;
      controls.maxDistance = 32;
      controls.maxPolarAngle = Math.PI / 2 - 0.04;
      controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      };
      controls.target.set(0, 0.6, 0);
      controls.update();

      // Transition & Walkthrough state
      let transitioning = false;
      let walkYaw = 0;
      let walkPitch = -0.05;
      const walkPos = new THREE.Vector3(0, 1.65, 2.0);
      const keysPressed = new Set<string>();
      let isWalkDragging = false;
      let walkPointerId: number | null = null;
      let lastPointerX = 0;
      let lastPointerY = 0;
      let pointerDownPos = { x: 0, y: 0 };
      const activePointerIds = new Set<number>();
      let hadMultiTouch = false;

      // Coalesced on-demand & paced Software-WebGL rendering
      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let loopActive = false;
      let lastTime = performance.now();

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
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

      const computePlanCenter = () => {
        const walls = planRef.current.walls;
        if (walls.length === 0) return new THREE.Vector3(0, 0, 0);
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const w of walls) {
          minX = Math.min(minX, w.start.x, w.end.x);
          maxX = Math.max(maxX, w.start.x, w.end.x);
          minZ = Math.min(minZ, w.start.y, w.end.y);
          maxZ = Math.max(maxZ, w.start.y, w.end.y);
        }
        return new THREE.Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
      };

      const stepFrame = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        let needsMoreFrames = false;

        if (cameraModeRef.current === 'walk') {
          // First-person Eye-Level Walkthrough (y = 1.65m)
          const speed = 2.8 * dt;
          let moveF = touchMoveRef.current.forward;
          let moveR = touchMoveRef.current.strafe;
          if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) moveF += 1;
          if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) moveF -= 1;
          if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) moveR += 1;
          if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) moveR -= 1;

          if (moveF !== 0 || moveR !== 0) {
            const forwardX = -Math.sin(walkYaw);
            const forwardZ = -Math.cos(walkYaw);
            const rightX = Math.cos(walkYaw);
            const rightZ = -Math.sin(walkYaw);
            const len = Math.hypot(moveF, moveR);
            const stepX = ((forwardX * moveF + rightX * moveR) / len) * speed;
            const stepZ = ((forwardZ * moveF + rightZ * moveR) / len) * speed;

            const nextX = walkPos.x + stepX;
            const nextZ = walkPos.z + stepZ;

            // Simple collision check against solid wall sections (allowing passing through doors!)
            let blocked = false;
            const playerR = 0.24;
            for (const w of planRef.current.walls) {
              const proj = projectPointOnSegment({ x: nextX, y: nextZ }, w.start, w.end);
              if (proj.distance < w.thickness / 2 + playerR) {
                // Check if near a door opening on this wall
                const wallLen = dist(w.start, w.end);
                const hitDist = proj.t * wallLen;
                const insideDoor = planRef.current.openings.some(
                  (op) =>
                    op.wallId === w.id &&
                    op.type === 'door' &&
                    Math.abs(hitDist - op.position * wallLen) < op.width / 2 - 0.05
                );
                if (!insideDoor) {
                  blocked = true;
                  break;
                }
              }
            }

            if (!blocked) {
              walkPos.x = nextX;
              walkPos.z = nextZ;
            }
          }

          camera.position.set(walkPos.x, 1.65, walkPos.z);
          const lookDist = 2.0;
          _vec3A.set(
            walkPos.x - Math.sin(walkYaw) * Math.cos(walkPitch) * lookDist,
            1.65 + Math.sin(walkPitch) * lookDist,
            walkPos.z - Math.cos(walkYaw) * Math.cos(walkPitch) * lookDist
          );
          camera.lookAt(_vec3A);
          needsMoreFrames =
            keysPressed.size > 0 ||
            isWalkDragging ||
            touchMoveRef.current.forward !== 0 ||
            touchMoveRef.current.strafe !== 0;
        } else {
          if (transitioning) {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosTarget.x, 6, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosTarget.y, 6, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosTarget.z, 6, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _camTargetTarget.x, 6, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _camTargetTarget.y, 6, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _camTargetTarget.z, 6, dt);
            if (
              camera.position.distanceTo(_camPosTarget) < 0.03 &&
              controls.target.distanceTo(_camTargetTarget) < 0.03
            ) {
              transitioning = false;
            } else {
              needsMoreFrames = true;
            }
          }
          const damped = controls.update();
          if (damped && !isSoftwareGl) needsMoreFrames = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            renderDirty = false;
            scheduleFrame();
          } else {
            loopActive = false;
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      };

      const scheduleFrame = () => {
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        loopActive = true;
        frameId = requestAnimationFrame(stepFrame);
      };

      const requestRender = () => {
        if (!loopActive) {
          lastTime = performance.now();
        }
        scheduleFrame();
      };

      const applyCameraPreset = (mode: Camera3DMode) => {
        const center = computePlanCenter();
        if (mode === 'orbit') {
          controls.enabled = true;
          _camTargetTarget.copy(center).setY(0.7);
          _camPosTarget.set(center.x + 1.5, 8.2, center.z + 9.2);
          transitioning = true;
          requestRender();
        } else if (mode === 'top') {
          controls.enabled = true;
          _camTargetTarget.copy(center).setY(0);
          _camPosTarget.set(center.x, 14.5, center.z + 0.01);
          transitioning = true;
          requestRender();
        } else if (mode === 'walk') {
          controls.enabled = false;
          transitioning = false;
          const firstRoom = roomsRef.current[0];
          if (firstRoom) {
            walkPos.set(firstRoom.centroid.x, 1.65, firstRoom.centroid.y);
          } else {
            walkPos.set(center.x, 1.65, center.z);
          }
          // Look toward plan center
          const dx = center.x - walkPos.x;
          const dz = center.z - walkPos.z;
          walkYaw = Math.hypot(dx, dz) > 0.2 ? Math.atan2(-dx, -dz) : 0;
          walkPitch = -0.04;
          requestRender();
        }
      };

      // Build 3D geometry from current FloorPlan & DetectedRooms
      const disposeGroup = (grp: THREE.Group) => {
        grp.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
            obj.geometry?.dispose();
            if (Array.isArray(obj.material)) {
              obj.material.forEach((m) => m.dispose());
            } else {
              obj.material?.dispose();
            }
          }
        });
        while (grp.children.length > 0) {
          grp.remove(grp.children[0]);
        }
      };

      const rebuildScene = () => {
        disposeGroup(planGroup);
        const curPlan = planRef.current;
        const curRooms = roomsRef.current;
        const curSel = selectionRef.current;
        const maxAniso = renderer.capabilities.getMaxAnisotropy();

        // 1. Floors for detected rooms
        for (const room of curRooms) {
          if (room.polygon.length < 3) continue;
          const shape = new THREE.Shape();
          shape.moveTo(room.polygon[0].x, -room.polygon[0].y);
          for (let i = 1; i < room.polygon.length; i++) {
            shape.lineTo(room.polygon[i].x, -room.polygon[i].y);
          }
          shape.closePath();

          const geo = new THREE.ShapeGeometry(shape);
          geo.rotateX(-Math.PI / 2);

          const tex = getFloorTexture(room.floorMaterial, room.floorColor, maxAniso);
          const floorRough = FLOOR_MATERIALS[room.floorMaterial]?.roughness ?? 0.65;
          const isSel = curSel?.type === 'room' && curSel.id === room.id;
          const floorMat = new THREE.MeshStandardMaterial({
            map: tex,
            roughness: floorRough,
            metalness: 0.02,
            emissive: isSel ? '#2563EB' : '#000000',
            emissiveIntensity: isSel ? 0.12 : 0,
          });
          const mesh = new THREE.Mesh(geo, floorMat);
          mesh.position.y = 0.004;
          mesh.receiveShadow = true;
          mesh.userData = { selectableType: 'room', selectableId: room.id };
          planGroup.add(mesh);
        }

        // 2. Walls with real door/window cutouts + 3D frames & door leaves
        const glassMat = new THREE.MeshPhysicalMaterial({
          color: '#D8F1FC',
          roughness: 0.06,
          metalness: 0.05,
          transmission: isSoftwareGl ? 0 : 0.88,
          transparent: true,
          opacity: isSoftwareGl ? 0.38 : 1,
          ior: 1.5,
          thickness: 0.04,
        });

        for (const wall of curPlan.walls) {
          const dx = wall.end.x - wall.start.x;
          const dy = wall.end.y - wall.start.y;
          const L = Math.hypot(dx, dy);
          if (L < 0.05) continue;

          const H = wall.height || curPlan.defaultWallHeight;
          const T = wall.thickness || curPlan.defaultWallThickness;
          const angle = Math.atan2(dy, dx);
          const isWallSel = curSel?.type === 'wall' && curSel.id === wall.id;

          const wallOps = curPlan.openings
            .filter((o) => o.wallId === wall.id)
            .map((o) => {
              const cx = o.position * L;
              const hw = Math.min(o.width / 2, L / 2 - 0.04);
              const x0 = clamp(cx - hw, 0.03, L - 0.1);
              const x1 = clamp(cx + hw, x0 + 0.06, L - 0.03);
              const y0 = o.type === 'door' ? 0 : clamp(o.sillHeight, 0.08, H - 0.3);
              const y1 = clamp(y0 + o.height, y0 + 0.18, H - 0.06);
              return { op: o, x0, x1, y0, y1 };
            })
            .sort((a, b) => a.x0 - b.x0);

          const doors = wallOps.filter((x) => x.op.type === 'door');
          const windows = wallOps.filter((x) => x.op.type === 'window');

          // Merge overlapping door intervals along bottom edge
          const mergedDoors: { x0: number; x1: number; y1: number }[] = [];
          for (const d of doors) {
            const last = mergedDoors[mergedDoors.length - 1];
            if (last && d.x0 <= last.x1 + 0.01) {
              last.x1 = Math.max(last.x1, d.x1);
              last.y1 = Math.max(last.y1, d.y1);
            } else {
              mergedDoors.push({ x0: d.x0, x1: d.x1, y1: d.y1 });
            }
          }

          const shape = new THREE.Shape();
          shape.moveTo(0, 0);
          for (const d of mergedDoors) {
            shape.lineTo(d.x0, 0);
            shape.lineTo(d.x0, d.y1);
            shape.lineTo(d.x1, d.y1);
            shape.lineTo(d.x1, 0);
          }
          shape.lineTo(L, 0);
          shape.lineTo(L, H);
          shape.lineTo(0, H);
          shape.closePath();

          for (const w of windows) {
            const hole = new THREE.Path();
            hole.moveTo(w.x0, w.y0);
            hole.lineTo(w.x0, w.y1);
            hole.lineTo(w.x1, w.y1);
            hole.lineTo(w.x1, w.y0);
            hole.closePath();
            shape.holes.push(hole);
          }

          const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
            depth: T,
            bevelEnabled: false,
            steps: 1,
          });
          extrudeGeo.translate(0, 0, -T / 2);

          const wallMatType = wall.material || 'paint';
          const wallColor = wall.color || '#F5F3EE';
          const wallTex = getWallTexture(wallMatType, wallColor, maxAniso);
          const wallRough = WALL_MATERIALS[wallMatType]?.roughness ?? 0.85;

          const wallMat = new THREE.MeshStandardMaterial({
            map: wallTex,
            roughness: wallRough,
            metalness: wallMatType === 'wall_tile' ? 0.08 : 0.02,
            emissive: isWallSel ? '#2563EB' : '#000000',
            emissiveIntensity: isWallSel ? 0.14 : 0,
          });

          const wallGroup = new THREE.Group();
          wallGroup.position.set(wall.start.x, 0, wall.start.y);
          wallGroup.rotation.y = -angle;

          const wallMesh = new THREE.Mesh(extrudeGeo, wallMat);
          wallMesh.castShadow = true;
          wallMesh.receiveShadow = true;
          wallMesh.userData = { selectableType: 'wall', selectableId: wall.id };
          wallGroup.add(wallMesh);

          // Add corner cylindrical post at start & end for seamless joint caps
          const capGeo = new THREE.CylinderGeometry(T / 2, T / 2, H, 12);
          const capStart = new THREE.Mesh(capGeo, wallMat);
          capStart.position.set(0, H / 2, 0);
          capStart.castShadow = true;
          capStart.receiveShadow = true;
          wallGroup.add(capStart);

          const capEnd = new THREE.Mesh(capGeo.clone(), wallMat);
          capEnd.position.set(L, H / 2, 0);
          capEnd.castShadow = true;
          capEnd.receiveShadow = true;
          wallGroup.add(capEnd);

          // Build 3D doors & windows inside this wall's local space
          for (const item of wallOps) {
            const { op, x0, x1, y0, y1 } = item;
            const opW = x1 - x0;
            const opH = y1 - y0;
            const cx = (x0 + x1) / 2;
            const isOpSel = curSel?.type === 'opening' && curSel.id === op.id;

            const frameMat = new THREE.MeshStandardMaterial({
              color: op.color || (op.type === 'door' ? '#D8CFC2' : '#FFFFFF'),
              roughness: 0.42,
              metalness: 0.08,
              emissive: isOpSel ? '#2563EB' : '#000000',
              emissiveIntensity: isOpSel ? 0.2 : 0,
            });
            const frameT = 0.045;
            const frameD = T + 0.025;

            if (op.type === 'door') {
              // Jambs + header
              const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(frameT, opH, frameD), frameMat);
              leftJamb.position.set(x0 + frameT / 2, opH / 2, 0);
              const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(frameT, opH, frameD), frameMat);
              rightJamb.position.set(x1 - frameT / 2, opH / 2, 0);
              const topJamb = new THREE.Mesh(new THREE.BoxGeometry(opW, frameT, frameD), frameMat);
              topJamb.position.set(cx, opH - frameT / 2, 0);

              // Door leaf pivoted at hinge, slightly ajar (26 deg)
              const leafW = Math.max(0.15, opW - frameT * 2);
              const leafH = opH - frameT;
              const leafPivot = new THREE.Group();
              const hingeX = op.hinge === 'left' ? x0 + frameT : x1 - frameT;
              leafPivot.position.set(hingeX, 0, 0);

              const leafGeo = new THREE.BoxGeometry(leafW, leafH, 0.04);
              leafGeo.translate(op.hinge === 'left' ? leafW / 2 : -leafW / 2, leafH / 2, 0);
              const leafMesh = new THREE.Mesh(leafGeo, frameMat);
              leafMesh.castShadow = true;
              leafMesh.receiveShadow = true;
              leafMesh.userData = { selectableType: 'opening', selectableId: op.id };

              // Handle
              const handleMat = new THREE.MeshStandardMaterial({
                color: '#CBD5E1',
                roughness: 0.2,
                metalness: 0.9,
              });
              const handle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.08), handleMat);
              handle.position.set(
                op.hinge === 'left' ? leafW - 0.09 : -leafW + 0.09,
                1.02,
                0
              );
              leafPivot.add(leafMesh, handle);

              // Swing angle
              const openAngle = 0.48; // ~27 deg
              const sign = op.hinge === 'left' ? -op.swing : op.swing;
              leafPivot.rotation.y = sign * openAngle;

              for (const m of [leftJamb, rightJamb, topJamb]) {
                m.castShadow = true;
                m.receiveShadow = true;
                m.userData = { selectableType: 'opening', selectableId: op.id };
                wallGroup.add(m);
              }
              wallGroup.add(leafPivot);
            } else {
              // Window frame (4 sides + center mullion + glass)
              const topBar = new THREE.Mesh(new THREE.BoxGeometry(opW, frameT, frameD), frameMat);
              topBar.position.set(cx, y1 - frameT / 2, 0);
              const botSill = new THREE.Mesh(new THREE.BoxGeometry(opW + 0.06, frameT, frameD + 0.05), frameMat);
              botSill.position.set(cx, y0 + frameT / 2, 0);
              const leftBar = new THREE.Mesh(new THREE.BoxGeometry(frameT, opH, frameD), frameMat);
              leftBar.position.set(x0 + frameT / 2, y0 + opH / 2, 0);
              const rightBar = new THREE.Mesh(new THREE.BoxGeometry(frameT, opH, frameD), frameMat);
              rightBar.position.set(x1 - frameT / 2, y0 + opH / 2, 0);
              const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.035, opH - frameT * 2, frameD * 0.7), frameMat);
              mullion.position.set(cx, y0 + opH / 2, 0);

              const pane = new THREE.Mesh(
                new THREE.BoxGeometry(Math.max(0.05, opW - frameT * 2), Math.max(0.05, opH - frameT * 2), 0.015),
                glassMat
              );
              pane.position.set(cx, y0 + opH / 2, 0);

              for (const m of [topBar, botSill, leftBar, rightBar, mullion, pane]) {
                m.userData = { selectableType: 'opening', selectableId: op.id };
                wallGroup.add(m);
              }
            }
          }

          planGroup.add(wallGroup);
        }

        // 3. Furniture 3D composite groups
        for (const item of curPlan.furniture) {
          const isSel = curSel?.type === 'furniture' && curSel.id === item.id;
          const group = createFurnitureMesh3D(item, isSel);
          group.position.set(item.x, 0.005, item.y);
          group.rotation.y = (-item.rotation * Math.PI) / 180;
          planGroup.add(group);
        }

        requestRender();
      };

      // Event bindings
      const onControlChange = () => requestRender();
      const onControlStart = () => {
        transitioning = false;
      };
      controls.addEventListener('change', onControlChange);
      controls.addEventListener('start', onControlStart);

      const raycaster = new THREE.Raycaster();
      const mouseNDC = new THREE.Vector2();

      const onPointerDown = (e: PointerEvent) => {
        activePointerIds.add(e.pointerId);
        if (activePointerIds.size > 1) {
          hadMultiTouch = true;
        } else if (activePointerIds.size === 1) {
          hadMultiTouch = false;
          pointerDownPos = { x: e.clientX, y: e.clientY };
        }

        if (cameraModeRef.current === 'walk') {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          if (walkPointerId === null) {
            walkPointerId = e.pointerId;
            isWalkDragging = true;
            lastPointerX = e.clientX;
            lastPointerY = e.clientY;
          }
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (
          cameraModeRef.current === 'walk' &&
          isWalkDragging &&
          e.pointerId === walkPointerId
        ) {
          const dx = e.clientX - lastPointerX;
          const dy = e.clientY - lastPointerY;
          lastPointerX = e.clientX;
          lastPointerY = e.clientY;
          const sens = e.pointerType === 'touch' ? 0.0055 : 0.0045;
          walkYaw -= dx * sens;
          walkPitch = clamp(walkPitch - dy * sens, -0.75, 0.75);
          requestRender();
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        activePointerIds.delete(e.pointerId);
        if (e.pointerId === walkPointerId) {
          walkPointerId = null;
          isWalkDragging = false;
        }
        if (hadMultiTouch) {
          if (activePointerIds.size === 0) hadMultiTouch = false;
          return;
        }
        if (cameraModeRef.current === 'walk') return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        const maxTapMove = e.pointerType === 'touch' ? 10 : 5;
        const moved = Math.hypot(
          e.clientX - pointerDownPos.x,
          e.clientY - pointerDownPos.y
        );
        if (moved > maxTapMove) return; // was orbit/pan drag

        const rect = renderer.domElement.getBoundingClientRect();
        mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(mouseNDC, camera);
        const hits = raycaster.intersectObjects(planGroup.children, true);

        let picked: SelectionTarget = null;
        for (const h of hits) {
          let obj: THREE.Object3D | null = h.object;
          while (obj && obj !== planGroup) {
            if (obj.userData?.selectableType && obj.userData?.selectableId) {
              picked = {
                type: obj.userData.selectableType,
                id: obj.userData.selectableId,
              };
              break;
            }
            obj = obj.parent;
          }
          if (picked) break;
        }
        onSelectRef.current(picked);
      };

      const onPointerCancel = (e: PointerEvent) => {
        activePointerIds.delete(e.pointerId);
        if (e.pointerId === walkPointerId) {
          walkPointerId = null;
          isWalkDragging = false;
        }
        if (activePointerIds.size === 0) hadMultiTouch = false;
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (
          document.activeElement instanceof HTMLInputElement ||
          document.activeElement instanceof HTMLTextAreaElement
        ) {
          return;
        }
        if (cameraModeRef.current === 'walk') {
          if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
            keysPressed.add(e.code);
            requestRender();
          }
        }
      };

      const onKeyUp = (e: KeyboardEvent) => {
        keysPressed.delete(e.code);
      };

      const onResize = () => {
        const w = container.clientWidth || 800;
        const h = container.clientHeight || 600;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      };

      const ro = new ResizeObserver(onResize);
      ro.observe(container);

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerCancel);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);

      engineRef.current = {
        renderer,
        scene,
        camera,
        controls,
        planGroup,
        rebuildScene,
        applyCameraPreset,
        requestRender,
      };

      rebuildScene();
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      applyCameraPreset(cameraModeRef.current);

      return () => {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        ro.disconnect();
        controls.removeEventListener('change', onControlChange);
        controls.removeEventListener('start', onControlStart);
        controls.dispose();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        disposeGroup(planGroup);
        groundGeo.dispose();
        groundMat.dispose();
        envTex.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        engineRef.current = null;
      };
    }, []);

    // Rebuild 3D meshes whenever plan, rooms, or selection change
    useEffect(() => {
      engineRef.current?.rebuildScene();
    }, [plan, rooms, selection]);

    // Apply camera preset when mode switches
    useEffect(() => {
      engineRef.current?.applyCameraPreset(cameraMode);
    }, [cameraMode]);

    const setTouchMove = (forward: number, strafe: number) => {
      touchMoveRef.current = { forward, strafe };
      engineRef.current?.requestRender();
    };

    const stopTouchMove = () => {
      touchMoveRef.current = { forward: 0, strafe: 0 };
    };

    return (
      <div className="relative w-full h-full overflow-hidden bg-[#EEF2F6] select-none">
        {/* Isolated WebGL mount container */}
        <div ref={mountRef} className="w-full h-full touch-none" />

        {/* Unified Bottom Camera Dock (zero backdrop-blur over WebGL) */}
        <div
          className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 rounded-xl border border-slate-300/90 bg-white/95 p-1.5 shadow-md"
        >
          <button
            type="button"
            onClick={() => onCameraModeChange('orbit')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              cameraMode === 'orbit'
                ? 'bg-[#2563EB] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Орбита 3D
          </button>
          <button
            type="button"
            onClick={() => onCameraModeChange('top')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              cameraMode === 'top'
                ? 'bg-[#2563EB] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Вид сверху
          </button>
          <button
            type="button"
            onClick={() => onCameraModeChange('walk')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              cameraMode === 'walk'
                ? 'bg-[#2563EB] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Прогулка (1.65 м)
          </button>
        </div>

        {/* Touch Walkthrough Movement Controls (visible in Walk mode) */}
        {cameraMode === 'walk' && (
          <div className="absolute bottom-16 left-4 z-10 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-300/90 bg-white/95 p-2 shadow-md touch-none">
            <div />
            <button
              type="button"
              aria-label="Идти вперёд"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setTouchMove(1, 0);
              }}
              onPointerUp={stopTouchMove}
              onPointerCancel={stopTouchMove}
              className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-50 active:bg-[#2563EB] active:text-white active:border-[#2563EB] flex items-center justify-center text-slate-700 transition-colors"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div />
            <button
              type="button"
              aria-label="Шаг влево"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setTouchMove(0, -1);
              }}
              onPointerUp={stopTouchMove}
              onPointerCancel={stopTouchMove}
              className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-50 active:bg-[#2563EB] active:text-white active:border-[#2563EB] flex items-center justify-center text-slate-700 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Идти назад"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setTouchMove(-1, 0);
              }}
              onPointerUp={stopTouchMove}
              onPointerCancel={stopTouchMove}
              className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-50 active:bg-[#2563EB] active:text-white active:border-[#2563EB] flex items-center justify-center text-slate-700 transition-colors"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Шаг вправо"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setTouchMove(0, 1);
              }}
              onPointerUp={stopTouchMove}
              onPointerCancel={stopTouchMove}
              className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-50 active:bg-[#2563EB] active:text-white active:border-[#2563EB] flex items-center justify-center text-slate-700 transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Walkthrough subtle hint banner */}
        {cameraMode === 'walk' && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-10 max-w-[92%] rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm text-center whitespace-normal sm:whitespace-nowrap">
            Прогулка (1.65 м): кнопки ходьбы или WASD — движение · палец или ЛКМ — обзор
          </div>
        )}
      </div>
    );
  }
);
