import * as THREE from 'three';
import { FurnitureItem } from '../types/planner';

/**
 * Builds composite multi-part procedural 3D models (THREE.Group) for each furniture kind.
 * Pivot is bottom-center (y = 0) so every piece sits flush on the floor.
 * Local X = width, Local Z = depth, Local Y = height.
 */
export function createFurnitureMesh3D(
  item: FurnitureItem,
  isSelected: boolean
): THREE.Group {
  const group = new THREE.Group();
  const w = Math.max(0.15, item.width);
  const d = Math.max(0.15, item.depth);
  const h = Math.max(0.015, item.height);

  const mainMat = new THREE.MeshStandardMaterial({
    color: item.color,
    roughness: 0.72,
    metalness: 0.04,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: item.accentColor || '#475569',
    roughness: 0.48,
    metalness: 0.12,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: item.color,
    roughness: 0.52,
    metalness: 0.05,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#2B303A',
    roughness: 0.32,
    metalness: 0.85,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#CBD5E1',
    roughness: 0.18,
    metalness: 0.92,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: '#F8FAFC',
    roughness: 0.28,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#CBE7F5',
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.35,
  });

  const addBox = (
    bw: number,
    bh: number,
    bd: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  const addCyl = (
    rt: number,
    rb: number,
    ch: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    segs = 16
  ) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, ch, segs), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  switch (item.kind) {
    case 'rug': {
      addBox(w, h, d, 0, h / 2, 0, mainMat);
      addBox(Math.max(0.05, w - 0.14), h * 0.4, Math.max(0.05, d - 0.14), 0, h + 0.002, 0, accentMat);
      break;
    }

    case 'sofa_3':
    case 'ikea_klippan':
    case 'hoff_sofa_monreal':
    case 'armchair':
    case 'hoff_chair_oslo': {
      const legH = item.kind === 'ikea_klippan' || item.kind === 'hoff_chair_oslo' ? 0.12 : 0.08;
      const seatH = h * 0.44;
      const armW = Math.min(0.18, w * 0.16);
      const backD = Math.min(0.22, d * 0.26);
      // 4 legs
      for (const lx of [-w / 2 + 0.08, w / 2 - 0.08]) {
        for (const lz of [-d / 2 + 0.08, d / 2 - 0.08]) {
          addCyl(
            0.025,
            0.018,
            legH,
            lx,
            legH / 2,
            lz,
            item.kind === 'ikea_klippan' ? chromeMat : darkMetalMat,
            10
          );
        }
      }
      // Base frame
      addBox(w, seatH * 0.55, d, 0, legH + seatH * 0.275, 0, accentMat);
      // Seat cushions
      const cushionCount =
        item.kind === 'sofa_3' || item.kind === 'hoff_sofa_monreal'
          ? 3
          : item.kind === 'ikea_klippan'
            ? 2
            : 1;
      const innerW = w - armW * 2;
      const cw = innerW / cushionCount - 0.015;
      for (let i = 0; i < cushionCount; i++) {
        const cx = -innerW / 2 + (innerW / cushionCount) * (i + 0.5);
        addBox(cw, seatH * 0.55, d - backD - 0.02, cx, legH + seatH * 0.78, backD / 2, mainMat);
      }
      // Armrests & Backrest
      const armH = item.kind === 'ikea_klippan' ? h - legH : h * 0.68;
      addBox(armW, armH, d, -w / 2 + armW / 2, legH + armH / 2, 0, mainMat);
      addBox(armW, armH, d, w / 2 - armW / 2, legH + armH / 2, 0, mainMat);
      addBox(w, h - legH, backD, 0, legH + (h - legH) / 2, -d / 2 + backD / 2, mainMat);
      break;
    }

    case 'ikea_poang': {
      // Cantilevered bentwood birch frame rails
      const railW = 0.045;
      for (const sx of [-w / 2 + railW / 2, w / 2 - railW / 2]) {
        addBox(railW, 0.04, d * 0.85, sx, 0.02, 0, accentMat);
        addBox(railW, 0.38, 0.04, sx, 0.21, -d * 0.24, accentMat);
        addBox(railW, 0.04, d * 0.72, sx, 0.42, 0.02, accentMat);
        addBox(railW, 0.035, d * 0.64, sx, 0.56, 0.04, accentMat);
      }
      // Tilted seat cushion & tall backrest cushion
      const seat = addBox(w - railW * 2, 0.09, d * 0.62, 0, 0.39, 0.08, mainMat);
      seat.rotation.x = -0.14;
      const back = addBox(w - railW * 2, h * 0.66, 0.09, 0, h * 0.65, -d * 0.25, mainMat);
      back.rotation.x = -0.24;
      // Headrest pad
      const head = addBox(w - railW * 2.2, 0.18, 0.11, 0, h - 0.11, -d * 0.34, mainMat);
      head.rotation.x = -0.2;
      break;
    }

    case 'ikea_strandmon': {
      const legH = 0.16;
      for (const lx of [-w / 2 + 0.09, w / 2 - 0.09]) {
        for (const lz of [-d / 2 + 0.1, d / 2 - 0.1]) {
          addCyl(0.026, 0.016, legH, lx, legH / 2, lz, darkMetalMat, 10);
        }
      }
      // Base & thick plush seat cushion
      addBox(w - 0.04, 0.14, d - 0.06, 0, legH + 0.07, 0, accentMat);
      addBox(w - 0.24, 0.15, d - 0.2, 0, legH + 0.2, 0.06, mainMat);
      // Rolled arms
      addBox(0.14, 0.38, d - 0.1, -w / 2 + 0.07, legH + 0.26, 0.02, mainMat);
      addBox(0.14, 0.38, d - 0.1, w / 2 - 0.07, legH + 0.26, 0.02, mainMat);
      // Tall wingback + ear wings
      addBox(w - 0.04, h - legH, 0.16, 0, legH + (h - legH) / 2, -d / 2 + 0.1, mainMat);
      addBox(0.08, h * 0.36, 0.24, -w / 2 + 0.06, h - h * 0.2, -d / 2 + 0.2, accentMat);
      addBox(0.08, h * 0.36, 0.24, w / 2 - 0.06, h - h * 0.2, -d / 2 + 0.2, accentMat);
      break;
    }

    case 'sofa_corner':
    case 'ikea_friheten':
    case 'hoff_sofa_boston': {
      const legH = item.kind === 'ikea_friheten' || item.kind === 'hoff_sofa_boston' ? 0.05 : 0.07;
      const seatD = Math.min(0.9, d * 0.55);
      const chaiseW = Math.min(0.95, w * 0.38);
      const backD = 0.2;
      const armW = 0.15;
      // Main section
      addBox(w, h * 0.48, seatD, 0, legH + h * 0.24, -d / 2 + seatD / 2, mainMat);
      // Chaise section (right side)
      addBox(chaiseW, h * 0.48, d - seatD, w / 2 - chaiseW / 2, legH + h * 0.24, seatD / 2, mainMat);
      // Backrests & 3 plush back pillows
      addBox(w, h - legH, backD, 0, legH + (h - legH) / 2, -d / 2 + backD / 2, accentMat);
      if (item.kind === 'ikea_friheten' || item.kind === 'hoff_sofa_boston') {
        const innerW = w - armW * 2;
        const cw = innerW / 3 - 0.03;
        for (let i = 0; i < 3; i++) {
          const cx = -innerW / 2 + (innerW / 3) * (i + 0.5);
          addBox(cw, h * 0.42, 0.16, cx, legH + h * 0.65, -d / 2 + backD + 0.08, mainMat);
        }
      }
      addBox(armW, h * 0.68, seatD, -w / 2 + armW / 2, legH + h * 0.34, -d / 2 + seatD / 2, mainMat);
      addBox(armW, h * 0.68, d, w / 2 - armW / 2, legH + h * 0.34, 0, mainMat);
      break;
    }

    case 'bed_double':
    case 'ikea_malm_bed':
    case 'hoff_bed_monica':
    case 'bed_single': {
      const frameH = item.kind === 'ikea_malm_bed' || item.kind === 'hoff_bed_monica' ? 0.3 : 0.26;
      const mattH = 0.22;
      const hbD = item.kind === 'hoff_bed_monica' ? 0.12 : item.kind === 'ikea_malm_bed' ? 0.06 : 0.1;
      const baseLift = item.kind === 'ikea_malm_bed' ? 0 : 0.05;
      // Frame
      addBox(w, frameH, d, 0, frameH / 2 + baseLift, 0, woodMat);
      // Headboard
      addBox(w + (item.kind === 'ikea_malm_bed' ? 0 : 0.04), h, hbD, 0, h / 2, -d / 2 + hbD / 2, item.kind === 'ikea_malm_bed' ? woodMat : accentMat);
      // Mattress
      addBox(w - 0.08, mattH, d - hbD - 0.06, 0, frameH + baseLift + mattH / 2, hbD / 2, whiteMat);
      // Blanket cover
      addBox(
        w - 0.05,
        mattH * 0.35,
        (d - hbD) * 0.62,
        0,
        frameH + baseLift + mattH + 0.01,
        d * 0.16,
        accentMat
      );
      // Pillows
      const pCount = item.kind === 'bed_single' ? 1 : 2;
      const pw = (w - 0.28) / pCount;
      for (let i = 0; i < pCount; i++) {
        const px = pCount === 1 ? 0 : (i === 0 ? -w * 0.22 : w * 0.22);
        addBox(pw, 0.11, 0.36, px, frameH + baseLift + mattH + 0.055, -d / 2 + hbD + 0.26, whiteMat);
      }
      break;
    }

    case 'wardrobe':
    case 'ikea_pax':
    case 'hoff_wardrobe_oscar':
    case 'lemana_wardrobe_larvik': {
      addBox(w, h, d, 0, h / 2, 0, mainMat);
      if (item.kind === 'lemana_wardrobe_larvik') {
        addBox(0.02, h - 0.06, 0.02, -w / 6, h / 2, d / 2 + 0.01, accentMat);
        addBox(0.02, h - 0.06, 0.02, w / 6, h / 2, d / 2 + 0.01, accentMat);
      } else {
        addBox(0.025, h - 0.06, 0.02, 0, h / 2, d / 2 + 0.01, accentMat);
        addBox(0.02, h * 0.45, 0.025, -0.06, h * 0.5, d / 2 + 0.015, chromeMat);
        addBox(0.02, h * 0.45, 0.025, 0.06, h * 0.5, d / 2 + 0.015, chromeMat);
      }
      if (item.kind === 'ikea_pax' || item.kind === 'hoff_wardrobe_oscar') {
        addBox(w + 0.01, 0.07, d + 0.01, 0, 0.035, 0, accentMat);
      }
      break;
    }

    case 'nightstand':
    case 'hoff_nightstand_lotta':
    case 'dresser':
    case 'hoff_dresser_kors': {
      const legH = 0.08;
      addBox(w, h - legH, d, 0, legH + (h - legH) / 2, 0, woodMat);
      const drawers = item.kind === 'dresser' || item.kind === 'hoff_dresser_kors' ? 3 : 2;
      const dh = (h - legH - 0.08) / drawers;
      for (let i = 0; i < drawers; i++) {
        const dy = legH + 0.05 + dh * (i + 0.5);
        addBox(w - 0.06, dh - 0.02, 0.02, 0, dy, d / 2 + 0.008, accentMat);
        addBox(w * 0.22, 0.018, 0.025, 0, dy, d / 2 + 0.02, chromeMat);
      }
      break;
    }

    case 'ikea_malm_dresser': {
      // Iconic handleless 2x3 flush drawer unit
      addBox(w, h, d, 0, h / 2, 0, mainMat);
      const dh = (h - 0.08) / 3;
      for (const colX of [-w * 0.245, w * 0.245]) {
        for (let r = 0; r < 3; r++) {
          const dy = 0.05 + dh * (r + 0.5);
          addBox(w * 0.46, dh - 0.022, 0.015, colX, dy, d / 2 + 0.005, accentMat);
        }
      }
      break;
    }

    case 'ikea_hemnes': {
      // Classic framed 8-drawer dresser with dark round knobs & profiled top
      const baseH = 0.09;
      addBox(w - 0.03, h - baseH - 0.03, d - 0.02, 0, baseH + (h - baseH - 0.03) / 2, 0, mainMat);
      addBox(w + 0.04, 0.035, d + 0.03, 0, h - 0.0175, 0, mainMat);
      for (const lx of [-w / 2 + 0.05, w / 2 - 0.05]) {
        for (const lz of [-d / 2 + 0.04, d / 2 - 0.04]) {
          addBox(0.05, baseH, 0.05, lx, baseH / 2, lz, mainMat);
        }
      }
      // 2 bottom wide rows x 2 columns + top row of 4 small drawers
      const rowsY = [baseH + 0.14, baseH + 0.4, h - 0.14];
      for (let r = 0; r < 3; r++) {
        const cols = r === 2 ? 4 : 2;
        const cw = (w - 0.12) / cols;
        const rh = r === 2 ? 0.15 : 0.22;
        for (let c = 0; c < cols; c++) {
          const cx = -w / 2 + 0.06 + cw * (c + 0.5);
          addBox(cw - 0.025, rh, 0.018, cx, rowsY[r], d / 2, accentMat);
          addCyl(0.012, 0.012, 0.02, cx, rowsY[r], d / 2 + 0.015, darkMetalMat, 10);
        }
      }
      break;
    }

    case 'ikea_alex_desk':
    case 'lemana_desk_loft': {
      const topT = 0.035;
      addBox(w, topT, d, 0, h - topT / 2, 0, mainMat);
      if (item.kind === 'lemana_desk_loft') {
        // Steel X/rect loft legs + right 3-shelf side rack
        const legH = h - topT;
        for (const lx of [-w / 2 + 0.04, w / 2 - 0.04]) {
          for (const lz of [-d / 2 + 0.04, d / 2 - 0.04]) {
            addBox(0.035, legH, 0.035, lx, legH / 2, lz, darkMetalMat);
          }
        }
        addBox(0.32, 0.025, d - 0.04, w / 2 - 0.18, 0.36, 0, mainMat);
      } else {
        const alexW = 0.36;
        const cabH = h - topT;
        addBox(alexW, cabH, d - 0.02, w / 2 - alexW / 2 - 0.02, cabH / 2, 0, mainMat);
        for (let i = 0; i < 5; i++) {
          const dy = 0.08 + ((cabH - 0.1) * (i + 0.5)) / 5;
          addBox(alexW - 0.03, cabH / 6, 0.015, w / 2 - alexW / 2 - 0.02, dy, (d - 0.02) / 2 + 0.005, accentMat);
        }
        for (const lz of [-d / 2 + 0.06, d / 2 - 0.06]) {
          addCyl(0.022, 0.02, cabH, -w / 2 + 0.07, cabH / 2, lz, darkMetalMat, 12);
        }
      }
      break;
    }

    case 'ikea_kallax':
    case 'lemana_shelf_space':
    case 'lemana_shelf_kub': {
      const cols = item.kind === 'ikea_kallax' ? 4 : 3;
      const rows = item.kind === 'ikea_kallax' || item.kind === 'lemana_shelf_space' ? 4 : 3;
      const outerT = item.kind === 'ikea_kallax' ? 0.038 : 0.024;
      const innerT = 0.016;
      addBox(outerT, h, d, -w / 2 + outerT / 2, h / 2, 0, mainMat);
      addBox(outerT, h, d, w / 2 - outerT / 2, h / 2, 0, mainMat);
      addBox(w, outerT, d, 0, outerT / 2, 0, mainMat);
      addBox(w, outerT, d, 0, h - outerT / 2, 0, mainMat);
      const innerW = w - outerT * 2;
      const innerH = h - outerT * 2;
      for (let i = 1; i < cols; i++) {
        const xPos = -innerW / 2 + (innerW * i) / cols;
        addBox(innerT, innerH, d - 0.005, xPos, h / 2, 0, mainMat);
      }
      for (let i = 1; i < rows; i++) {
        const yPos = outerT + (innerH * i) / rows;
        addBox(innerW, innerT, d - 0.005, 0, yPos, 0, mainMat);
      }
      break;
    }

    case 'bookshelf':
    case 'ikea_billy':
    case 'ikea_enhet':
    case 'ikea_vesken':
    case 'lemana_mirror_sensea': {
      const sideT = item.kind === 'ikea_vesken' ? 0.02 : 0.028;
      if (item.kind === 'ikea_vesken') {
        for (const lx of [-w / 2 + 0.02, w / 2 - 0.02]) {
          for (const lz of [-d / 2 + 0.02, d / 2 - 0.02]) {
            addCyl(0.012, 0.012, h, lx, h / 2, lz, accentMat, 8);
          }
        }
        for (let i = 0; i < 4; i++) {
          const sy = 0.08 + ((h - 0.14) * i) / 3;
          addBox(w, 0.035, d, 0, sy, 0, whiteMat);
        }
      } else if (item.kind === 'lemana_mirror_sensea') {
        addBox(w, h, d, 0, h / 2, 0, mainMat);
        addBox(w - 0.03, h * 0.45, 0.015, 0, h * 0.74, d / 2 + 0.005, accentMat);
        addBox(w - 0.03, h * 0.45, 0.015, 0, h * 0.26, d / 2 + 0.005, accentMat);
      } else {
        addBox(sideT, h, d, -w / 2 + sideT / 2, h / 2, 0, woodMat);
        addBox(sideT, h, d, w / 2 - sideT / 2, h / 2, 0, woodMat);
        addBox(w, h, 0.02, 0, h / 2, -d / 2 + 0.01, accentMat);
        const shelves = item.kind === 'ikea_billy' ? 6 : 5;
        for (let i = 0; i <= shelves; i++) {
          const sy = 0.06 + ((h - 0.1) * i) / shelves;
          addBox(w - sideT * 2, 0.025, d, 0, sy, 0, woodMat);
        }
      }
      break;
    }

    case 'lemana_system_larvij': {
      // Open metal wire wardrobe system (vertical standards + shelves + hanging rod)
      for (const sx of [-w / 2 + 0.04, -w * 0.16, w * 0.16, w / 2 - 0.04]) {
        addBox(0.025, h, 0.025, sx, h / 2, -d / 2 + 0.02, accentMat);
      }
      for (const sy of [0.35, 0.75, 1.55, h - 0.08]) {
        addBox(w, 0.022, d - 0.04, 0, sy, 0, mainMat);
      }
      // Chrome clothes rail
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, w * 0.62, 10),
        chromeMat
      );
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0.1, 1.42, 0.04);
      group.add(rail);
      break;
    }

    case 'tv_stand': {
      const legH = 0.12;
      const cabH = Math.max(0.32, h - legH);
      addBox(w, cabH, d, 0, legH + cabH / 2, 0, mainMat);
      for (const lx of [-w / 2 + 0.08, w / 2 - 0.08]) {
        for (const lz of [-d / 2 + 0.06, d / 2 - 0.06]) {
          addCyl(0.02, 0.015, legH, lx, legH / 2, lz, darkMetalMat, 10);
        }
      }
      const tvW = w * 0.78;
      const tvH = tvW * 0.56;
      addBox(0.18, 0.02, 0.16, 0, legH + cabH + 0.01, 0, darkMetalMat);
      addBox(0.05, 0.12, 0.04, 0, legH + cabH + 0.07, 0, darkMetalMat);
      addBox(tvW, tvH, 0.035, 0, legH + cabH + 0.1 + tvH / 2, 0, darkMetalMat);
      break;
    }

    case 'hoff_wall_olivia': {
      // Low console + tall left column + upper floating cabinet + TV screen
      addBox(w, 0.38, d, 0, 0.19, 0, mainMat);
      addBox(w * 0.26, h, d, -w / 2 + w * 0.13, h / 2, 0, accentMat);
      addBox(w * 0.56, 0.34, d * 0.72, w * 0.12, h - 0.2, -d * 0.14, mainMat);
      const tvW = w * 0.52;
      const tvH = tvW * 0.56;
      addBox(tvW, tvH, 0.035, w * 0.1, 0.48 + tvH / 2, 0, darkMetalMat);
      break;
    }

    case 'ikea_lack': {
      const topT = 0.05;
      const legS = 0.05;
      addBox(w, topT, d, 0, h - topT / 2, 0, mainMat);
      const legH = h - topT;
      for (const lx of [-w / 2 + legS / 2, w / 2 - legS / 2]) {
        for (const lz of [-d / 2 + legS / 2, d / 2 - legS / 2]) {
          addBox(legS, legH, legS, lx, legH / 2, lz, mainMat);
        }
      }
      break;
    }

    case 'coffee_table':
    case 'hoff_table_largo':
    case 'dining_table':
    case 'ikea_ekedalen':
    case 'hoff_table_toulouse':
    case 'bar_counter': {
      const topT = 0.045;
      addBox(w, topT, d, 0, h - topT / 2, 0, woodMat);
      const legH = h - topT;
      for (const lx of [-w / 2 + 0.06, w / 2 - 0.06]) {
        for (const lz of [-d / 2 + 0.06, d / 2 - 0.06]) {
          if (item.kind === 'ikea_ekedalen') {
            addBox(0.055, legH, 0.055, lx, legH / 2, lz, woodMat);
          } else if (item.kind === 'hoff_table_largo' || item.kind === 'hoff_table_toulouse') {
            addBox(0.035, legH, 0.035, lx, legH / 2, lz, darkMetalMat);
          } else {
            addCyl(0.025, 0.02, legH, lx, legH / 2, lz, darkMetalMat, 12);
          }
        }
      }
      break;
    }

    case 'lemana_island_delinia': {
      const topT = 0.045;
      addBox(w - 0.04, h - topT, d - 0.14, 0, (h - topT) / 2, -0.05, mainMat);
      addBox(w, topT, d, 0, h - topT / 2, 0, accentMat);
      break;
    }

    case 'chair':
    case 'ikea_ingolf':
    case 'hoff_chair_eiffel': {
      const seatY = h * 0.5;
      addBox(w, 0.038, d, 0, seatY, 0, mainMat);
      if (item.kind === 'ikea_ingolf') {
        addBox(0.035, h - seatY, 0.035, -w / 2 + 0.03, seatY + (h - seatY) / 2, -d / 2 + 0.03, mainMat);
        addBox(0.035, h - seatY, 0.035, w / 2 - 0.03, seatY + (h - seatY) / 2, -d / 2 + 0.03, mainMat);
        addBox(w, 0.06, 0.035, 0, h - 0.03, -d / 2 + 0.03, mainMat);
        const bar1 = addBox(0.028, h - seatY - 0.06, 0.022, 0, seatY + (h - seatY) * 0.45, -d / 2 + 0.03, accentMat);
        bar1.rotation.z = 0.65;
        const bar2 = addBox(0.028, h - seatY - 0.06, 0.022, 0, seatY + (h - seatY) * 0.45, -d / 2 + 0.03, accentMat);
        bar2.rotation.z = -0.65;
      } else {
        addBox(w, h - seatY, 0.04, 0, seatY + (h - seatY) / 2, -d / 2 + 0.02, item.kind === 'hoff_chair_eiffel' ? mainMat : accentMat);
      }
      for (const lx of [-w / 2 + 0.04, w / 2 - 0.04]) {
        for (const lz of [-d / 2 + 0.04, d / 2 - 0.04]) {
          if (item.kind === 'ikea_ingolf') {
            addBox(0.034, seatY, 0.034, lx, seatY / 2, lz, mainMat);
          } else {
            addCyl(
              0.018,
              0.014,
              seatY,
              lx,
              seatY / 2,
              lz,
              item.kind === 'hoff_chair_eiffel' ? accentMat : darkMetalMat,
              10
            );
          }
        }
      }
      break;
    }

    case 'ikea_raskog': {
      // Iconic 3-tier rolling steel cart
      for (const lx of [-w / 2 + 0.025, w / 2 - 0.025]) {
        for (const lz of [-d / 2 + 0.025, d / 2 - 0.025]) {
          addCyl(0.011, 0.011, h - 0.05, lx, h / 2 + 0.01, lz, mainMat, 8);
          addCyl(0.018, 0.018, 0.04, lx, 0.02, lz, darkMetalMat, 8);
        }
      }
      for (const ty of [0.16, 0.44, h - 0.04]) {
        addBox(w, 0.06, d, 0, ty, 0, mainMat);
      }
      break;
    }

    case 'kitchen_counter':
    case 'ikea_metod':
    case 'hoff_kitchen_loft':
    case 'lemana_kitchen_delinia': {
      const baseH = 0.86;
      // Lower cabinets
      addBox(w, baseH - 0.04, d, 0, (baseH - 0.04) / 2, 0, mainMat);
      // Countertop
      addBox(w + 0.02, 0.04, d + 0.03, 0, baseH - 0.02, 0.01, accentMat);
      // Sink & faucet on left
      addBox(0.5, 0.02, d * 0.62, -w / 2 + 0.48, baseH + 0.005, 0, chromeMat);
      addCyl(0.015, 0.015, 0.22, -w / 2 + 0.48, baseH + 0.11, -d * 0.25, chromeMat, 10);
      // Cooktop on right
      addBox(0.56, 0.015, d * 0.7, w / 2 - 0.48, baseH + 0.008, 0, darkMetalMat);
      // Upper wall cabinets
      const upperH = Math.max(0.55, h - 1.45);
      addBox(w, upperH, d * 0.56, 0, 1.45 + upperH / 2, -d * 0.22, mainMat);
      break;
    }

    case 'lemana_kitchen_sophia': {
      const baseH = 0.86;
      const cD = Math.min(0.6, d * 0.42);
      const wingW = Math.min(0.6, w * 0.3);
      // Main run along -Z edge
      addBox(w, baseH - 0.04, cD, 0, (baseH - 0.04) / 2, -d / 2 + cD / 2, mainMat);
      addBox(w + 0.02, 0.04, cD + 0.03, 0, baseH - 0.02, -d / 2 + cD / 2 + 0.01, accentMat);
      // Right wing along +X edge
      addBox(wingW, baseH - 0.04, d - cD, w / 2 - wingW / 2, (baseH - 0.04) / 2, cD / 2, mainMat);
      addBox(wingW + 0.03, 0.04, d - cD + 0.02, w / 2 - wingW / 2 - 0.01, baseH - 0.02, cD / 2, accentMat);
      // Sink & faucet
      addBox(0.48, 0.02, cD * 0.62, -w / 2 + 0.48, baseH + 0.005, -d / 2 + cD / 2, chromeMat);
      addCyl(0.015, 0.015, 0.22, -w / 2 + 0.48, baseH + 0.11, -d / 2 + cD * 0.25, chromeMat, 10);
      // Cooktop on wing
      addBox(wingW * 0.72, 0.015, 0.54, w / 2 - wingW / 2, baseH + 0.008, d / 2 - 0.45, darkMetalMat);
      // Upper cabinets along main run
      const upperH = Math.max(0.55, h - 1.45);
      addBox(w, upperH, cD * 0.56, 0, 1.45 + upperH / 2, -d / 2 + cD * 0.28, mainMat);
      break;
    }

    case 'fridge': {
      addBox(w, h, d, 0, h / 2, 0, mainMat);
      // Door seam & vertical handles
      addBox(w + 0.005, 0.015, 0.02, 0, h * 0.34, d / 2, accentMat);
      addBox(0.022, h * 0.4, 0.03, -w / 2 + 0.07, h * 0.65, d / 2 + 0.02, chromeMat);
      addBox(0.022, h * 0.22, 0.03, -w / 2 + 0.07, h * 0.18, d / 2 + 0.02, chromeMat);
      break;
    }

    case 'stove': {
      addBox(w, h, d, 0, h / 2, 0, mainMat);
      addBox(w - 0.04, 0.02, d - 0.04, 0, h + 0.005, 0, darkMetalMat);
      addBox(w - 0.1, h * 0.42, 0.02, 0, h * 0.42, d / 2 + 0.008, darkMetalMat);
      addBox(w - 0.16, 0.02, 0.03, 0, h * 0.66, d / 2 + 0.02, chromeMat);
      break;
    }

    case 'bathtub':
    case 'lemana_bath_sensea': {
      // Outer shell
      addBox(w, h, d, 0, h / 2, 0, whiteMat);
      // Water/basin top inset
      addBox(w - 0.14, 0.04, d - 0.14, 0, h - 0.015, 0, glassMat);
      // Chrome faucet on right
      addCyl(0.02, 0.02, 0.16, w / 2 - 0.08, h + 0.08, 0, chromeMat, 12);
      break;
    }

    case 'shower':
    case 'lemana_shower_sensea': {
      // Tray
      addBox(w, 0.12, d, 0, 0.06, 0, whiteMat);
      // Glass enclosure walls
      addBox(0.02, h - 0.12, d, w / 2 - 0.01, 0.12 + (h - 0.12) / 2, 0, glassMat);
      addBox(w, h - 0.12, 0.02, 0, 0.12 + (h - 0.12) / 2, d / 2 - 0.01, glassMat);
      // Chrome shower column
      addCyl(0.016, 0.016, h - 0.25, -w / 2 + 0.08, h / 2, -d / 2 + 0.08, chromeMat, 10);
      addCyl(0.11, 0.11, 0.02, -w / 2 + 0.2, h - 0.15, -d / 2 + 0.2, chromeMat, 16);
      break;
    }

    case 'toilet':
    case 'lemana_toilet_sensea': {
      if (item.kind === 'lemana_toilet_sensea') {
        // Slim concealed installation module + wall-hung bowl + flush plate
        addBox(w, h, d * 0.18, 0, h / 2, -d / 2 + d * 0.09, whiteMat);
        addBox(0.18, 0.11, 0.015, 0, h * 0.78, -d / 2 + d * 0.18 + 0.005, chromeMat);
        addCyl(w * 0.34, w * 0.24, 0.26, 0, 0.34, d * 0.1, whiteMat, 16);
        addBox(w * 0.84, 0.05, d * 0.68, 0, 0.48, d * 0.12, whiteMat);
      } else {
        addCyl(w * 0.36, w * 0.28, h * 0.5, 0, h * 0.25, d * 0.12, whiteMat, 16);
        addBox(w * 0.85, 0.05, d * 0.6, 0, h * 0.52, d * 0.12, whiteMat);
        addBox(w, h * 0.9, d * 0.3, 0, h * 0.45, -d / 2 + d * 0.15, whiteMat);
        addCyl(0.02, 0.02, 0.02, 0, h * 0.91, -d / 2 + d * 0.15, chromeMat, 12);
      }
      break;
    }

    case 'sink_vanity':
    case 'hoff_vanity_ameli': {
      const cabH = h * 0.82;
      addBox(w, cabH, d, 0, cabH / 2, 0, item.kind === 'hoff_vanity_ameli' ? mainMat : accentMat);
      addBox(w + 0.02, 0.06, d + 0.02, 0, cabH + 0.03, 0, whiteMat);
      addCyl(w * 0.28, w * 0.24, 0.08, 0, cabH + 0.09, 0.02, whiteMat, 16);
      addCyl(0.015, 0.015, 0.16, 0, cabH + 0.14, -d / 2 + 0.08, chromeMat, 10);
      break;
    }

    case 'ikea_godmorgon':
    case 'lemana_vanity_sensea': {
      // Floating wall-mounted 2-drawer vanity + integrated ceramic basin
      const lift = 0.2;
      const cabH = Math.max(0.36, h - lift);
      addBox(w, cabH, d, 0, lift + cabH / 2, 0, mainMat);
      addBox(w - 0.03, cabH * 0.44, 0.015, 0, lift + cabH * 0.26, d / 2 + 0.004, accentMat);
      addBox(w - 0.03, cabH * 0.44, 0.015, 0, lift + cabH * 0.74, d / 2 + 0.004, accentMat);
      addBox(w + 0.02, 0.05, d + 0.02, 0, lift + cabH + 0.025, 0, whiteMat);
      addBox(w * 0.72, 0.025, d * 0.6, 0, lift + cabH + 0.055, 0.03, glassMat);
      addCyl(0.015, 0.015, 0.15, 0, lift + cabH + 0.12, -d / 2 + 0.07, chromeMat, 10);
      break;
    }

    case 'washer': {
      addBox(w, h, d, 0, h / 2, 0, whiteMat);
      // Drum door
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(Math.min(w, d) * 0.32, Math.min(w, d) * 0.32, 0.04, 24),
        darkMetalMat
      );
      drum.rotation.x = Math.PI / 2;
      drum.position.set(0, h * 0.46, d / 2 + 0.005);
      group.add(drum);
      // Control strip
      addBox(w - 0.06, 0.09, 0.02, 0, h - 0.08, d / 2 + 0.005, accentMat);
      break;
    }
  }

  // Subtle selection outline box on floor
  if (isSelected) {
    const ringGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.06, 0.02, d + 0.06));
    const ringMat = new THREE.LineBasicMaterial({ color: 0x2563eb });
    const ring = new THREE.LineSegments(ringGeo, ringMat);
    ring.position.y = 0.015;
    group.add(ring);
  }

  group.userData = { selectableType: 'furniture', selectableId: item.id };
  return group;
}
