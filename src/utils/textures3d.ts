import * as THREE from 'three';
import { FloorMaterialType, WallMaterialType } from '../types/planner';

const textureCache = new Map<string, THREE.CanvasTexture>();
const previewUrlCache = new Map<string, string>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (isNaN(num)) return [210, 195, 175];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function drawFloorPattern(
  ctx: CanvasRenderingContext2D,
  size: number,
  materialType: FloorMaterialType,
  baseHex: string
) {
  const [r, g, b] = hexToRgb(baseHex);
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);

  if (materialType === 'laminate_light' || materialType === 'parquet_oak') {
    const planksX = materialType === 'parquet_oak' ? 4 : 3;
    const planksY = 12;
    const pw = size / planksX;
    const ph = size / planksY;

    for (let row = 0; row < planksY; row++) {
      const offset = (row % 2) * (pw * 0.5);
      for (let col = -1; col <= planksX; col++) {
        const px = col * pw + offset;
        const py = row * ph;
        const delta = ((row * 7 + col * 13) % 15) - 7;
        ctx.fillStyle = `rgb(${clampByte(r + delta)},${clampByte(g + delta * 0.9)},${clampByte(b + delta * 0.8)})`;
        ctx.fillRect(px, py, pw, ph);

        ctx.strokeStyle = `rgba(${clampByte(r - 22)},${clampByte(g - 22)},${clampByte(b - 20)},0.16)`;
        ctx.lineWidth = 1;
        for (let s = 0; s < 4; s++) {
          const gy = py + (s + 0.5) * (ph / 4);
          ctx.beginPath();
          ctx.moveTo(px + 2, gy);
          ctx.bezierCurveTo(
            px + pw * 0.33,
            gy + ((s % 2) - 0.5) * 4,
            px + pw * 0.66,
            gy - ((s % 2) - 0.5) * 4,
            px + pw - 2,
            gy
          );
          ctx.stroke();
        }

        ctx.strokeStyle = `rgba(${clampByte(r - 38)},${clampByte(g - 38)},${clampByte(b - 35)},0.35)`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px, py, pw, ph);
      }
    }
  } else if (materialType === 'linoleum') {
    // Seamless linoleum sheet: soft printed strips/terrazzo flecks with very subtle sheet sheen
    const strips = 6;
    const sw = size / strips;
    for (let i = 0; i < strips; i++) {
      const delta = (i % 2 === 0 ? 4 : -4) + ((i * 5) % 5) - 2;
      ctx.fillStyle = `rgb(${clampByte(r + delta)},${clampByte(g + delta)},${clampByte(b + delta)})`;
      ctx.fillRect(i * sw, 0, sw, size);
      ctx.strokeStyle = `rgba(${clampByte(r - 16)},${clampByte(g - 16)},${clampByte(b - 16)},0.18)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(i * sw, 0);
      ctx.lineTo(i * sw, size);
      ctx.stroke();
    }
    // Fine terrazzo/mineral flecks characteristic of residential & commercial linoleum
    for (let i = 0; i < 650; i++) {
      const x = (i * 89 + 13) % size;
      const y = (i * 173 + Math.floor(i / 5) * 29) % size;
      const rad = (i % 3) + 1;
      const d = i % 2 === 0 ? 20 : -22;
      ctx.fillStyle = `rgba(${clampByte(r + d)},${clampByte(g + d)},${clampByte(b + d)},0.24)`;
      ctx.fillRect(x, y, rad, rad);
    }
  } else if (materialType === 'tile_light' || materialType === 'tile_dark') {
    const tiles = 4;
    const ts = size / tiles;
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const delta = ((x * 5 + y * 9) % 9) - 4;
        ctx.fillStyle = `rgb(${clampByte(r + delta)},${clampByte(g + delta)},${clampByte(b + delta)})`;
        ctx.fillRect(x * ts, y * ts, ts, ts);
        ctx.strokeStyle =
          materialType === 'tile_dark'
            ? 'rgba(15, 23, 42, 0.45)'
            : 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x * ts, y * ts, ts, ts);
      }
    }
  } else if (materialType === 'concrete') {
    for (let i = 0; i < 2400; i++) {
      const x = (i * 73) % size;
      const y = (i * 197 + Math.floor(i / 7) * 31) % size;
      const d = (i % 18) - 9;
      ctx.fillStyle = `rgba(${clampByte(r + d)},${clampByte(g + d)},${clampByte(b + d)},0.35)`;
      ctx.fillRect(x, y, 3, 3);
    }
  } else if (materialType === 'carpet_beige') {
    for (let i = 0; i < 4000; i++) {
      const x = (i * 47) % size;
      const y = (i * 113) % size;
      const d = (i % 16) - 8;
      ctx.fillStyle = `rgba(${clampByte(r + d)},${clampByte(g + d)},${clampByte(b + d)},0.48)`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

function drawWallPattern(
  ctx: CanvasRenderingContext2D,
  size: number,
  materialType: WallMaterialType,
  baseHex: string
) {
  const [r, g, b] = hexToRgb(baseHex);
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);

  if (materialType === 'paint') {
    // Very fine roller stipple
    for (let i = 0; i < 1600; i++) {
      const x = (i * 61) % size;
      const y = (i * 139) % size;
      const d = (i % 8) - 4;
      ctx.fillStyle = `rgba(${clampByte(r + d)},${clampByte(g + d)},${clampByte(b + d)},0.25)`;
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (materialType === 'wallpaper_plain') {
    // Linen / "рогожка" cross-weave texture
    const step = 8;
    ctx.lineWidth = 1;
    for (let x = 0; x < size; x += step) {
      ctx.strokeStyle =
        (x / step) % 2 === 0
          ? `rgba(${clampByte(r - 14)},${clampByte(g - 14)},${clampByte(b - 14)},0.22)`
          : `rgba(${clampByte(r + 12)},${clampByte(g + 12)},${clampByte(b + 12)},0.18)`;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    for (let y = 0; y < size; y += step) {
      ctx.strokeStyle =
        (y / step) % 2 === 0
          ? `rgba(${clampByte(r - 12)},${clampByte(g - 12)},${clampByte(b - 12)},0.2)`
          : `rgba(${clampByte(r + 10)},${clampByte(g + 10)},${clampByte(b + 10)},0.16)`;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  } else if (materialType === 'wallpaper_stripe') {
    const bands = 8;
    const bw = size / bands;
    for (let i = 0; i < bands; i++) {
      if (i % 2 === 1) {
        ctx.fillStyle = `rgba(${clampByte(r - 18)},${clampByte(g - 18)},${clampByte(b - 16)},0.28)`;
        ctx.fillRect(i * bw, 0, bw, size);
      }
      ctx.strokeStyle = `rgba(${clampByte(r - 26)},${clampByte(g - 26)},${clampByte(b - 24)},0.2)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(i * bw, 0);
      ctx.lineTo(i * bw, size);
      ctx.stroke();
    }
  } else if (materialType === 'wallpaper_botanical') {
    // Minimalist repeating leaf-sprig motif
    const cell = size / 4;
    ctx.strokeStyle = `rgba(${clampByte(r - 42)},${clampByte(g - 32)},${clampByte(b - 42)},0.42)`;
    ctx.fillStyle = `rgba(${clampByte(r - 36)},${clampByte(g - 24)},${clampByte(b - 36)},0.28)`;
    ctx.lineWidth = 1.6;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const cx = (col + 0.5) * cell + (row % 2 === 0 ? 0 : cell * 0.25);
        const cy = (row + 0.5) * cell;
        ctx.beginPath();
        ctx.moveTo(cx, cy + cell * 0.26);
        ctx.quadraticCurveTo(cx + 4, cy, cx, cy - cell * 0.26);
        ctx.stroke();
        for (const side of [-1, 1]) {
          for (const dy of [-0.08, 0.08]) {
            ctx.beginPath();
            ctx.ellipse(
              cx + side * cell * 0.1,
              cy + dy * cell,
              cell * 0.08,
              cell * 0.035,
              side * 0.55,
              0,
              Math.PI * 2
            );
            ctx.fill();
            ctx.stroke();
          }
        }
      }
    }
  } else if (materialType === 'wall_panel_wood') {
    // Vertical acoustic fluted MDF wood slats ("рейки")
    const slats = 12;
    const sw = size / slats;
    const gap = Math.max(3, sw * 0.26);
    for (let i = 0; i < slats; i++) {
      const sx = i * sw;
      // Dark acoustic felt backing in the groove
      ctx.fillStyle = `rgb(${clampByte(r - 78)},${clampByte(g - 78)},${clampByte(b - 78)})`;
      ctx.fillRect(sx, 0, gap, size);
      // Wood slat face
      const delta = ((i * 7) % 11) - 5;
      ctx.fillStyle = `rgb(${clampByte(r + delta)},${clampByte(g + delta * 0.9)},${clampByte(b + delta * 0.8)})`;
      ctx.fillRect(sx + gap, 0, sw - gap, size);
      // Highlight on slat edge
      ctx.fillStyle = `rgba(255,255,255,0.14)`;
      ctx.fillRect(sx + gap, 0, 2, size);
    }
  } else if (materialType === 'wall_panel_mdf') {
    // Large-format marble / stone wall panels with subtle veining
    const panels = 2;
    const pw = size / panels;
    for (let i = 0; i < panels; i++) {
      ctx.strokeStyle = `rgba(${clampByte(r - 36)},${clampByte(g - 36)},${clampByte(b - 36)},0.55)`;
      ctx.lineWidth = 2;
      ctx.strokeRect(i * pw, 0, pw, size);
    }
    // Marble veins
    ctx.strokeStyle = `rgba(${clampByte(r - 45)},${clampByte(g - 45)},${clampByte(b - 40)},0.25)`;
    ctx.lineWidth = 2;
    for (let v = 0; v < 5; v++) {
      ctx.beginPath();
      const y0 = (v * size) / 5 + 15;
      ctx.moveTo(0, y0);
      ctx.bezierCurveTo(size * 0.35, y0 + 28, size * 0.65, y0 - 24, size, y0 + 18);
      ctx.stroke();
    }
  } else if (materialType === 'wall_tile') {
    // Subway "кабанчик" tile grid (staggered)
    const rows = 8;
    const cols = 4;
    const th = size / rows;
    const tw = size / cols;
    for (let row = 0; row < rows; row++) {
      const off = (row % 2) * (tw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const tx = col * tw + off;
        const ty = row * th;
        const delta = ((row * 5 + col * 7) % 9) - 4;
        ctx.fillStyle = `rgb(${clampByte(r + delta)},${clampByte(g + delta)},${clampByte(b + delta)})`;
        ctx.fillRect(tx, ty, tw, th);
        // Gloss bevel highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx + 2, ty + 2, tw - 4, th - 4);
        // Grout line
        ctx.strokeStyle = `rgba(${clampByte(r - 45)},${clampByte(g - 45)},${clampByte(b - 45)},0.55)`;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(tx, ty, tw, th);
      }
    }
  } else if (materialType === 'brick') {
    const rows = 10;
    const cols = 4;
    const bh = size / rows;
    const bw = size / cols;
    // Mortar bed
    ctx.fillStyle = `rgb(${clampByte(r + 18)},${clampByte(g + 16)},${clampByte(b + 14)})`;
    ctx.fillRect(0, 0, size, size);
    const mortar = 4;
    for (let row = 0; row < rows; row++) {
      const off = (row % 2) * (bw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const bx = col * bw + off + mortar / 2;
        const by = row * bh + mortar / 2;
        const delta = ((row * 11 + col * 17) % 19) - 9;
        ctx.fillStyle = `rgb(${clampByte(r + delta)},${clampByte(g + delta * 0.9)},${clampByte(b + delta * 0.85)})`;
        ctx.fillRect(bx, by, bw - mortar, bh - mortar);
      }
    }
  } else if (materialType === 'plaster') {
    // Travertine / Venetian decorative plaster clouding
    for (let i = 0; i < 1200; i++) {
      const x = (i * 83) % size;
      const y = (i * 149 + Math.floor(i / 6) * 23) % size;
      const wPatch = 6 + (i % 14);
      const hPatch = 3 + (i % 6);
      const d = (i % 16) - 8;
      ctx.fillStyle = `rgba(${clampByte(r + d)},${clampByte(g + d)},${clampByte(b + d)},0.22)`;
      ctx.fillRect(x, y, wPatch, hPatch);
    }
  }
}

/**
 * Generates crisp procedural CanvasTextures for room floors with SRGBColorSpace and RepeatWrapping.
 */
export function getFloorTexture(
  materialType: FloorMaterialType,
  baseHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const key = `floor_${materialType}_${baseHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  drawFloorPattern(ctx, size, materialType, baseHex);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(0.65, 0.65);
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;

  textureCache.set(key, texture);
  return texture;
}

/**
 * Generates crisp procedural CanvasTextures for walls (paint, wallpapers, wood panels, tile, brick, plaster).
 */
export function getWallTexture(
  materialType: WallMaterialType,
  baseHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const key = `wall_${materialType}_${baseHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  drawWallPattern(ctx, size, materialType, baseHex);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(0.75, 0.75);
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;

  textureCache.set(key, texture);
  return texture;
}

/**
 * Returns a cached small PNG data URL for material swatches in UI cards & inspectors.
 */
export function getMaterialPreviewDataUrl(
  surface: 'wall' | 'floor',
  materialType: WallMaterialType | FloorMaterialType,
  baseHex: string
): string {
  const key = `prev_${surface}_${materialType}_${baseHex}`;
  const cached = previewUrlCache.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  if (surface === 'floor') {
    drawFloorPattern(ctx, size, materialType as FloorMaterialType, baseHex);
  } else {
    drawWallPattern(ctx, size, materialType as WallMaterialType, baseHex);
  }

  const url = canvas.toDataURL('image/png');
  previewUrlCache.set(key, url);
  return url;
}
