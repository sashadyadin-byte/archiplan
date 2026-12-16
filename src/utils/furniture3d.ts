import * as THREE from 'three';
import { FurnitureItem } from '../types/planner';

/**
 * Builds composite multi-part procedural 3D models (THREE.Group) for each furniture kind.
 * Pivot is bottom-center (y = 0) so every piece sits flush on the floor.
 * Local X = width, Local Z = depth, Local Y = height.
 * Front faces +Z; back faces -Z.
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
    case 'rug':
    case 'lemana_rug_scandi': {
      addBox(w, h, d, 0, h / 2, 0, mainMat);
      addBox(Math.max(0.05, w - 0.14), h * 0.4, Math.max(0.05, d - 0.14), 0, h + 0.002, 0, accentMat);
      break;
    }

    case 'lemana_rug_round': {
      const r = Math.min(w, d) / 2;
      addCyl(r, r, h, 0, h / 2, 0, mainMat, 28);
      addCyl(Math.max(0.05, r - 0.08), Math.max(0.05, r - 0.08), h * 0.4, 0, h + 0.002, 0, accentMat, 28);
      break;
    }

    case 'sofa_3':
    case 'hoff_sofa_monreal':
    case 'hoff_sofa_amsterdam':
    case 'hoff_sofa_loft_velvet':
    case 'armchair':
    case 'hoff_chair_oslo': {
      const legH = item.kind === 'hoff_chair_oslo' || item.kind === 'hoff_sofa_loft_velvet' ? 0.12 : 0.08;
      const seatH = h * 0.44;
      const armW = Math.min(0.18, w * 0.16);
      const backD = Math.min(0.22, d * 0.26);
      for (const lx of [-w / 2 + 0.08, w / 2 - 0.08]) {
        for (const lz of [-d / 2 + 0.08, d / 2 - 0.08]) {
          addCyl(0.025, 0.018, legH, lx, legH / 2, lz, darkMetalMat, 10);
        }
      }
      addBox(w, seatH * 0.55, d, 0, legH + seatH * 0.275, 0, accentMat);
      const cushionCount =
        item.kind === 'sofa_3' ||
        item.kind === 'hoff_sofa_monreal' ||
        item.kind === 'hoff_sofa_amsterdam'
          ? 3
          : item.kind === 'hoff_sofa_loft_velvet'
            ? 2
            : 1;
      const innerW = w - armW * 2;
      const cw = innerW / cushionCount - 0.015;
      for (let i = 0; i < cushionCount; i++) {
        const cx = -innerW / 2 + (innerW / cushionCount) * (i + 0.5);
        addBox(cw, seatH * 0.55, d - backD - 0.02, cx, legH + seatH * 0.78, backD / 2, mainMat);
      }
      const armH = h * 0.68;
      addBox(armW, armH, d, -w / 2 + armW / 2, legH + armH / 2, 0, mainMat);
      addBox(armW, armH, d, w / 2 - armW / 2, legH + armH / 2, 0, mainMat);
      addBox(w, h - legH, backD, 0, legH + (h - legH) / 2, -d / 2 + backD / 2, mainMat);
      break;
    }

    case 'hoff_chair_berg': {
      const legH = 0.16;
      for (const lx of [-w / 2 + 0.09, w / 2 - 0.09]) {
        for (const lz of [-d / 2 + 0.1, d / 2 - 0.1]) {
          addCyl(0.026, 0.016, legH, lx, legH / 2, lz, darkMetalMat, 10);
        }
      }
      addBox(w - 0.04, 0.14, d - 0.06, 0, legH + 0.07, 0, accentMat);
      addBox(w - 0.24, 0.15, d - 0.2, 0, legH + 0.2, 0.06, mainMat);
      addBox(0.14, 0.38, d - 0.1, -w / 2 + 0.07, legH + 0.26, 0.02, mainMat);
      addBox(0.14, 0.38, d - 0.1, w / 2 - 0.07, legH + 0.26, 0.02, mainMat);
      addBox(w - 0.04, h - legH, 0.16, 0, legH + (h - legH) / 2, -d / 2 + 0.1, mainMat);
      addBox(0.08, h * 0.36, 0.24, -w / 2 + 0.06, h - h * 0.2, -d / 2 + 0.2, accentMat);
      addBox(0.08, h * 0.36, 0.24, w / 2 - 0.06, h - h * 0.2, -d / 2 + 0.2, accentMat);
      break;
    }

    case 'hoff_pouf_velvet': {
      const r = Math.min(w, d) / 2;
      addCyl(r * 0.94, r, 0.06, 0, 0.03, 0, darkMetalMat, 20);
      addCyl(r, r * 0.98, h - 0.06, 0, 0.06 + (h - 0.06) / 2, 0, mainMat, 24);
      break;
    }

    case 'sofa_corner':
    case 'hoff_sofa_boston': {
      const legH = item.kind === 'hoff_sofa_boston' ? 0.05 : 0.07;
      const seatD = Math.min(0.9, d * 0.55);
      const chaiseW = Math.min(0.95, w * 0.38);
      const backD = 0.2;
      const armW = 0.15;
      addBox(w, h * 0.48, seatD, 0, legH + h * 0.24, -d / 2 + seatD / 2, mainMat);
      addBox(chaiseW, h * 0.48, d - seatD, w / 2 - chaiseW / 2, legH + h * 0.24, seatD / 2, mainMat);
      addBox(w, h - legH, backD, 0, legH + (h - legH) / 2, -d / 2 + backD / 2, accentMat);
      if (item.kind === 'hoff_sofa_boston') {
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

    case 'hoff_sofa_piter_u': {
      const legH = 0.06;
      const seatD = Math.min(0.9, d * 0.54);
      const wingW = Math.min(0.88, w * 0.28);
      const backD = 0.2;
      const armW = 0.14;
      addBox(w, h * 0.46, seatD, 0, legH + h * 0.23, -d / 2 + seatD / 2, mainMat);
      addBox(wingW, h * 0.46, d - seatD, -w / 2 + wingW / 2, legH + h * 0.23, seatD / 2, mainMat);
      addBox(wingW, h * 0.46, d - seatD, w / 2 - wingW / 2, legH + h * 0.23, seatD / 2, mainMat);
      addBox(w, h - legH, backD, 0, legH + (h - legH) / 2, -d / 2 + backD / 2, accentMat);
      addBox(armW, h * 0.66, d, -w / 2 + armW / 2, legH + h * 0.33, 0, mainMat);
      addBox(armW, h * 0.66, d, w / 2 - armW / 2, legH + h * 0.33, 0, mainMat);
      break;
    }

    case 'bed_double':
    case 'hoff_bed_monica':
    case 'hoff_bed_ameli_180':
    case 'bed_single':
    case 'hoff_bed_nord_90': {
      const isSingle = item.kind === 'bed_single' || item.kind === 'hoff_bed_nord_90';
      const frameH = item.kind === 'hoff_bed_monica' || item.kind === 'hoff_bed_ameli_180' ? 0.3 : 0.26;
      const mattH = 0.22;
      const hbD = item.kind === 'hoff_bed_monica' || item.kind === 'hoff_bed_ameli_180' ? 0.12 : 0.1;
      const baseLift = 0.05;
      addBox(w, frameH, d, 0, frameH / 2 + baseLift, 0, woodMat);
      addBox(w + 0.04, h, hbD, 0, h / 2, -d / 2 + hbD / 2, accentMat);
      addBox(w - 0.08, mattH, d - hbD - 0.06, 0, frameH + baseLift + mattH / 2, hbD / 2, whiteMat);
      addBox(
        w - 0.05,
        mattH * 0.35,
        (d - hbD) * 0.62,
        0,
        frameH + baseLift + mattH + 0.01,
        d * 0.16,
        accentMat
      );
      const pCount = isSingle ? 1 : 2;
      const pw = (w - 0.28) / pCount;
      for (let i = 0; i < pCount; i++) {
        const px = pCount === 1 ? 0 : (i === 0 ? -w * 0.22 : w * 0.22);
        addBox(pw, 0.11, 0.36, px, frameH + baseLift + mattH + 0.055, -d / 2 + hbD + 0.26, whiteMat);
      }
      break;
    }

    case 'wardrobe':
    case 'hoff_wardrobe_oscar':
    case 'hoff_wardrobe_bremen':
    case 'lemana_wardrobe_larvik':
    case 'lemana_wardrobe_luxe_2d': {
      addBox(w, h, d, 0, h / 2, 0, mainMat);
      if (item.kind === 'hoff_wardrobe_bremen') {
        for (const sx of [-w / 4, 0, w / 4]) {
          addBox(0.018, h - 0.06, 0.02, sx, h / 2, d / 2 + 0.01, accentMat);
        }
      } else if (item.kind === 'lemana_wardrobe_larvik') {
        addBox(0.02, h - 0.06, 0.02, -w / 6, h / 2, d / 2 + 0.01, accentMat);
        addBox(0.02, h - 0.06, 0.02, w / 6, h / 2, d / 2 + 0.01, accentMat);
      } else {
        addBox(0.025, h - 0.06, 0.02, 0, h / 2, d / 2 + 0.01, accentMat);
        addBox(0.02, h * 0.45, 0.025, -0.06, h * 0.5, d / 2 + 0.015, chromeMat);
        addBox(0.02, h * 0.45, 0.025, 0.06, h * 0.5, d / 2 + 0.015, chromeMat);
      }
      if (item.kind === 'hoff_wardrobe_oscar' || item.kind === 'hoff_wardrobe_bremen') {
        addBox(w + 0.01, 0.07, d + 0.01, 0, 0.035, 0, accentMat);
      }
      break;
    }

    case 'nightstand':
    case 'hoff_nightstand_lotta':
    case 'lemana_nightstand_oak':
    case 'dresser':
    case 'hoff_dresser_kors':
    case 'lemana_dresser_oak': {
      const legH = 0.08;
      addBox(w, h - legH, d, 0, legH + (h - legH) / 2, 0, woodMat);
      const drawers =
        item.kind === 'dresser' || item.kind === 'hoff_dresser_kors' || item.kind === 'lemana_dresser_oak'
          ? 3
          : 2;
      const dh = (h - legH - 0.08) / drawers;
      for (let i = 0; i < drawers; i++) {
        const dy = legH + 0.05 + dh * (i + 0.5);
        addBox(w - 0.06, dh - 0.02, 0.02, 0, dy, d / 2 + 0.008, accentMat);
        addBox(w * 0.22, 0.018, 0.025, 0, dy, d / 2 + 0.02, chromeMat);
      }
      break;
    }

    case 'hoff_dresser_bruno': {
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

    case 'lemana_desk_loft':
    case 'lemana_desk_scandi':
    case 'lemana_desk_compact':
    case 'hoff_console_hall':
    case 'hoff_vanity_table_marta': {
      const topT = 0.035;
      addBox(w, topT, d, 0, h - topT / 2, 0, mainMat);
      const legH = h - topT;
      if (item.kind === 'lemana_desk_scandi') {
        const cabW = 0.36;
        addBox(cabW, legH, d - 0.02, w / 2 - cabW / 2 - 0.02, legH / 2, 0, mainMat);
        for (let i = 0; i < 4; i++) {
          const dy = 0.08 + ((legH - 0.1) * (i + 0.5)) / 4;
          addBox(cabW - 0.03, legH / 5, 0.015, w / 2 - cabW / 2 - 0.02, dy, (d - 0.02) / 2 + 0.005, accentMat);
        }
        for (const lz of [-d / 2 + 0.06, d / 2 - 0.06]) {
          addCyl(0.022, 0.02, legH, -w / 2 + 0.07, legH / 2, lz, darkMetalMat, 12);
        }
      } else {
        for (const lx of [-w / 2 + 0.04, w / 2 - 0.04]) {
          for (const lz of [-d / 2 + 0.04, d / 2 - 0.04]) {
            addBox(0.032, legH, 0.032, lx, legH / 2, lz, darkMetalMat);
          }
        }
        if (item.kind === 'lemana_desk_loft') {
          addBox(0.32, 0.025, d - 0.04, w / 2 - 0.18, 0.36, 0, mainMat);
        } else if (item.kind === 'hoff_vanity_table_marta') {
          // Drawer apron & framed round mirror on top
          addBox(w - 0.1, 0.12, d - 0.06, 0, h - 0.09, 0, mainMat);
          addCyl(0.24, 0.24, 0.025, 0, h + 0.28, -d / 2 + 0.04, accentMat, 20).rotation.x = Math.PI / 2;
          addCyl(0.21, 0.21, 0.03, 0, h + 0.28, -d / 2 + 0.045, glassMat, 20).rotation.x = Math.PI / 2;
        }
      }
      break;
    }

    case 'lemana_shelf_space':
    case 'lemana_shelf_kub':
    case 'lemana_shelf_kub4': {
      const cols = item.kind === 'lemana_shelf_kub4' ? 4 : 3;
      const rows = item.kind === 'lemana_shelf_kub' ? 3 : 4;
      const outerT = 0.03;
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

    case 'lemana_rack_loft': {
      for (const lx of [-w / 2 + 0.025, w / 2 - 0.025]) {
        for (const lz of [-d / 2 + 0.025, d / 2 - 0.025]) {
          addBox(0.028, h, 0.028, lx, h / 2, lz, darkMetalMat);
        }
      }
      for (let i = 0; i < 5; i++) {
        const sy = 0.1 + ((h - 0.16) * i) / 4;
        addBox(w - 0.02, 0.028, d - 0.02, 0, sy, 0, woodMat);
      }
      break;
    }

    case 'bookshelf':
    case 'hoff_cabinet_tall_bath':
    case 'lemana_pantry_delinia':
    case 'lemana_shelf_bath_wire':
    case 'lemana_mirror_sensea': {
      const sideT = 0.026;
      if (item.kind === 'lemana_shelf_bath_wire') {
        for (const lx of [-w / 2 + 0.02, w / 2 - 0.02]) {
          for (const lz of [-d / 2 + 0.02, d / 2 - 0.02]) {
            addCyl(0.012, 0.012, h, lx, h / 2, lz, chromeMat, 8);
          }
        }
        for (let i = 0; i < 4; i++) {
          const sy = 0.08 + ((h - 0.14) * i) / 3;
          addBox(w, 0.032, d, 0, sy, 0, whiteMat);
        }
      } else if (item.kind === 'lemana_mirror_sensea' || item.kind === 'hoff_cabinet_tall_bath' || item.kind === 'lemana_pantry_delinia') {
        addBox(w, h, d, 0, h / 2, 0, mainMat);
        addBox(w - 0.03, h * 0.45, 0.015, 0, h * 0.74, d / 2 + 0.005, accentMat);
        addBox(w - 0.03, h * 0.45, 0.015, 0, h * 0.26, d / 2 + 0.005, accentMat);
      } else {
        addBox(sideT, h, d, -w / 2 + sideT / 2, h / 2, 0, woodMat);
        addBox(sideT, h, d, w / 2 - sideT / 2, h / 2, 0, woodMat);
        addBox(w, h, 0.02, 0, h / 2, -d / 2 + 0.01, accentMat);
        for (let i = 0; i <= 5; i++) {
          const sy = 0.06 + ((h - 0.1) * i) / 5;
          addBox(w - sideT * 2, 0.025, d, 0, sy, 0, woodMat);
        }
      }
      break;
    }

    case 'lemana_mirror_floor': {
      addBox(w, h, 0.04, 0, h / 2, 0, accentMat);
      addBox(w - 0.06, h - 0.08, 0.015, 0, h / 2, 0.025, glassMat);
      addBox(w - 0.1, 0.03, d * 0.7, 0, 0.015, -d * 0.15, accentMat);
      break;
    }

    case 'hoff_mirror_led': {
      addBox(w, h, 0.025, 0, 1.45, -d / 2 + 0.02, accentMat);
      addBox(w - 0.04, h - 0.04, 0.015, 0, 1.45, -d / 2 + 0.04, glassMat);
      addBox(w, 0.025, d, 0, 1.12, 0, whiteMat);
      break;
    }

    case 'lemana_hall_bench':
    case 'hoff_bench_bath': {
      const legH = h - 0.04;
      addBox(w, 0.035, d, 0, h - 0.0175, 0, woodMat);
      addBox(w - 0.08, 0.025, d - 0.06, 0, 0.14, 0, accentMat);
      for (const lx of [-w / 2 + 0.035, w / 2 - 0.035]) {
        for (const lz of [-d / 2 + 0.035, d / 2 - 0.035]) {
          addBox(0.03, legH, 0.03, lx, legH / 2, lz, item.kind === 'lemana_hall_bench' ? darkMetalMat : woodMat);
        }
      }
      break;
    }

    case 'lemana_system_larvij': {
      for (const sx of [-w / 2 + 0.04, -w * 0.16, w * 0.16, w / 2 - 0.04]) {
        addBox(0.025, h, 0.025, sx, h / 2, -d / 2 + 0.02, accentMat);
      }
      for (const sy of [0.35, 0.75, 1.55, h - 0.08]) {
        addBox(w, 0.022, d - 0.04, 0, sy, 0, mainMat);
      }
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, w * 0.62, 10),
        chromeMat
      );
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0.1, 1.42, 0.04);
      group.add(rail);
      break;
    }

    case 'tv_stand':
    case 'hoff_tv_vienna':
    case 'lemana_tv_nord': {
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
      addBox(w, 0.38, d, 0, 0.19, 0, mainMat);
      addBox(w * 0.26, h, d, -w / 2 + w * 0.13, h / 2, 0, accentMat);
      addBox(w * 0.56, 0.34, d * 0.72, w * 0.12, h - 0.2, -d * 0.14, mainMat);
      const tvW = w * 0.52;
      const tvH = tvW * 0.56;
      addBox(tvW, tvH, 0.035, w * 0.1, 0.48 + tvH / 2, 0, darkMetalMat);
      break;
    }

    case 'hoff_table_round_milan':
    case 'hoff_table_round_rim': {
      const r = Math.min(w, d) / 2;
      const topT = 0.038;
      addCyl(r, r, topT, 0, h - topT / 2, 0, woodMat, 24);
      const legH = h - topT;
      addCyl(0.045, 0.065, legH, 0, legH / 2, 0, darkMetalMat, 16);
      addCyl(r * 0.52, r * 0.52, 0.025, 0, 0.0125, 0, darkMetalMat, 20);
      break;
    }

    case 'coffee_table':
    case 'hoff_table_largo':
    case 'dining_table':
    case 'hoff_table_toulouse':
    case 'hoff_table_compact':
    case 'bar_counter': {
      const topT = 0.045;
      addBox(w, topT, d, 0, h - topT / 2, 0, woodMat);
      const legH = h - topT;
      for (const lx of [-w / 2 + 0.06, w / 2 - 0.06]) {
        for (const lz of [-d / 2 + 0.06, d / 2 - 0.06]) {
          addBox(0.035, legH, 0.035, lx, legH / 2, lz, darkMetalMat);
        }
      }
      break;
    }

    case 'lemana_bar_delinia':
    case 'lemana_island_delinia': {
      const topT = 0.045;
      addBox(w - 0.04, h - topT, d - 0.14, 0, (h - topT) / 2, -0.05, mainMat);
      addBox(w, topT, d, 0, h - topT / 2, 0, accentMat);
      break;
    }

    case 'chair':
    case 'hoff_chair_eiffel':
    case 'hoff_chair_velvet': {
      const seatY = h * 0.5;
      addBox(w, 0.04, d, 0, seatY, 0, mainMat);
      addBox(w, h - seatY, 0.04, 0, seatY + (h - seatY) / 2, -d / 2 + 0.02, mainMat);
      for (const lx of [-w / 2 + 0.04, w / 2 - 0.04]) {
        for (const lz of [-d / 2 + 0.04, d / 2 - 0.04]) {
          addCyl(0.018, 0.014, seatY, lx, seatY / 2, lz, accentMat, 10);
        }
      }
      break;
    }

    case 'hoff_barstool_loft': {
      const r = Math.min(w, d) / 2;
      const seatY = h * 0.74;
      addCyl(r, r * 0.92, 0.06, 0, seatY, 0, mainMat, 18);
      addBox(w * 0.85, h - seatY, 0.035, 0, seatY + (h - seatY) / 2, -r + 0.03, mainMat);
      for (const lx of [-r * 0.65, r * 0.65]) {
        for (const lz of [-r * 0.65, r * 0.65]) {
          addCyl(0.015, 0.012, seatY, lx, seatY / 2, lz, darkMetalMat, 8);
        }
      }
      addBox(w * 0.72, 0.02, d * 0.72, 0, 0.25, 0, darkMetalMat);
      break;
    }

    case 'lemana_cart_kitchen':
    case 'hoff_basket_laundry': {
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
    case 'hoff_kitchen_loft':
    case 'hoff_kitchen_provence':
    case 'lemana_kitchen_delinia':
    case 'lemana_kitchen_delinia_300': {
      const baseH = 0.86;
      addBox(w, baseH - 0.04, d, 0, (baseH - 0.04) / 2, 0, mainMat);
      addBox(w + 0.02, 0.04, d + 0.03, 0, baseH - 0.02, 0.01, accentMat);
      addBox(0.5, 0.02, d * 0.62, -w / 2 + 0.48, baseH + 0.005, 0, chromeMat);
      addCyl(0.015, 0.015, 0.22, -w / 2 + 0.48, baseH + 0.11, -d * 0.25, chromeMat, 10);
      addBox(0.56, 0.015, d * 0.7, w / 2 - 0.48, baseH + 0.008, 0, darkMetalMat);
      const upperH = Math.max(0.55, h - 1.45);
      addBox(w, upperH, d * 0.56, 0, 1.45 + upperH / 2, -d * 0.22, mainMat);
      break;
    }

    case 'lemana_kitchen_sophia': {
      const baseH = 0.86;
      const cD = Math.min(0.6, d * 0.42);
      const wingW = Math.min(0.6, w * 0.3);
      addBox(w, baseH - 0.04, cD, 0, (baseH - 0.04) / 2, -d / 2 + cD / 2, mainMat);
      addBox(w + 0.02, 0.04, cD + 0.03, 0, baseH - 0.02, -d / 2 + cD / 2 + 0.01, accentMat);
      addBox(wingW, baseH - 0.04, d - cD, w / 2 - wingW / 2, (baseH - 0.04) / 2, cD / 2, mainMat);
      addBox(wingW + 0.03, 0.04, d - cD + 0.02, w / 2 - wingW / 2 - 0.01, baseH - 0.02, cD / 2, accentMat);
      addBox(0.48, 0.02, cD * 0.62, -w / 2 + 0.48, baseH + 0.005, -d / 2 + cD / 2, chromeMat);
      addCyl(0.015, 0.015, 0.22, -w / 2 + 0.48, baseH + 0.11, -d / 2 + cD * 0.25, chromeMat, 10);
      addBox(wingW * 0.72, 0.015, 0.54, w / 2 - wingW / 2, baseH + 0.008, d / 2 - 0.45, darkMetalMat);
      const upperH = Math.max(0.55, h - 1.45);
      addBox(w, upperH, cD * 0.56, 0, 1.45 + upperH / 2, -d / 2 + cD * 0.28, mainMat);
      break;
    }

    case 'fridge':
    case 'lemana_fridge_builtin': {
      addBox(w, h, d, 0, h / 2, 0, mainMat);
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
    case 'lemana_bath_sensea':
    case 'lemana_bath_sensea_150': {
      addBox(w, h, d, 0, h / 2, 0, whiteMat);
      addBox(w - 0.14, 0.04, d - 0.14, 0, h - 0.015, 0, glassMat);
      addCyl(0.02, 0.02, 0.16, w / 2 - 0.08, h + 0.08, 0, chromeMat, 12);
      break;
    }

    case 'shower':
    case 'lemana_shower_sensea': {
      addBox(w, 0.12, d, 0, 0.06, 0, whiteMat);
      addBox(0.02, h - 0.12, d, w / 2 - 0.01, 0.12 + (h - 0.12) / 2, 0, glassMat);
      addBox(w, h - 0.12, 0.02, 0, 0.12 + (h - 0.12) / 2, d / 2 - 0.01, glassMat);
      addCyl(0.016, 0.016, h - 0.25, -w / 2 + 0.08, h / 2, -d / 2 + 0.08, chromeMat, 10);
      addCyl(0.11, 0.11, 0.02, -w / 2 + 0.2, h - 0.15, -d / 2 + 0.2, chromeMat, 16);
      break;
    }

    case 'lemana_shower_walkin': {
      addBox(w, 0.04, d, 0, 0.02, 0, whiteMat);
      addBox(w * 0.72, h - 0.04, 0.02, -w * 0.14, 0.04 + (h - 0.04) / 2, d / 2 - 0.01, glassMat);
      addBox(w * 0.72, 0.03, 0.035, -w * 0.14, h, d / 2 - 0.01, darkMetalMat);
      addCyl(0.016, 0.016, h - 0.2, -w / 2 + 0.08, h / 2, -d / 2 + 0.08, darkMetalMat, 10);
      addCyl(0.12, 0.12, 0.02, -w / 2 + 0.22, h - 0.15, -d / 2 + 0.22, darkMetalMat, 16);
      break;
    }

    case 'toilet':
    case 'lemana_toilet_sensea': {
      if (item.kind === 'lemana_toilet_sensea') {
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
    case 'hoff_vanity_ameli':
    case 'hoff_vanity_compact_60': {
      const cabH = h * 0.82;
      addBox(w, cabH, d, 0, cabH / 2, 0, mainMat);
      addBox(w + 0.02, 0.06, d + 0.02, 0, cabH + 0.03, 0, whiteMat);
      addCyl(w * 0.28, w * 0.24, 0.08, 0, cabH + 0.09, 0.02, whiteMat, 16);
      addCyl(0.015, 0.015, 0.16, 0, cabH + 0.14, -d / 2 + 0.08, chromeMat, 10);
      break;
    }

    case 'lemana_vanity_sensea':
    case 'lemana_vanity_sensea_100': {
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
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(Math.min(w, d) * 0.32, Math.min(w, d) * 0.32, 0.04, 24),
        darkMetalMat
      );
      drum.rotation.x = Math.PI / 2;
      drum.position.set(0, h * 0.46, d / 2 + 0.005);
      group.add(drum);
      addBox(w - 0.06, 0.09, 0.02, 0, h - 0.08, d / 2 + 0.005, accentMat);
      break;
    }
  }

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
