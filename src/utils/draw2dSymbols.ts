import { FurnitureItem } from '../types/planner';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Draws detailed architectural 2D top-down CAD symbols for furniture in local meter space
 * (centered at 0,0 with width along X and depth along Y).
 */
export function drawFurniture2D(
  ctx: CanvasRenderingContext2D,
  item: FurnitureItem,
  isSelected: boolean,
  isHovered: boolean
) {
  const w = item.width;
  const d = item.depth;
  const hw = w / 2;
  const hd = d / 2;

  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate((item.rotation * Math.PI) / 180);

  const strokeColor = isSelected
    ? '#2563EB'
    : isHovered
      ? '#3B82F6'
      : '#334155';
  const lineWidth = isSelected ? 0.024 : 0.015;
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = item.color;

  switch (item.kind) {
    case 'rug': {
      ctx.fillStyle = item.color;
      ctx.globalAlpha = 0.72;
      roundRectPath(ctx, -hw, -hd, w, d, 0.03);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = item.accentColor || '#94A3B8';
      ctx.stroke();
      // Inner border pattern
      ctx.lineWidth = 0.01;
      ctx.strokeRect(-hw + 0.08, -hd + 0.08, Math.max(0.05, w - 0.16), Math.max(0.05, d - 0.16));
      break;
    }

    case 'sofa_3':
    case 'ikea_klippan':
    case 'hoff_sofa_monreal':
    case 'armchair':
    case 'hoff_chair_oslo': {
      const armW = Math.min(0.16, w * 0.15);
      const backD = Math.min(0.22, d * 0.25);
      roundRectPath(ctx, -hw, -hd, w, d, item.kind === 'ikea_klippan' ? 0.025 : 0.04);
      ctx.fill();
      ctx.stroke();
      // Backrest & armrests
      ctx.fillStyle = item.accentColor || '#475569';
      roundRectPath(ctx, -hw, -hd, w, backD, 0.02);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -hw, -hd, armW, d, 0.02);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, hw - armW, -hd, armW, d, 0.02);
      ctx.fill();
      ctx.stroke();
      // Cushion dividers
      if (item.kind === 'sofa_3' || item.kind === 'ikea_klippan' || item.kind === 'hoff_sofa_monreal') {
        const count = item.kind === 'ikea_klippan' ? 2 : 3;
        const innerW = w - armW * 2;
        for (let i = 1; i < count; i++) {
          const cx = -hw + armW + (innerW * i) / count;
          ctx.beginPath();
          ctx.moveTo(cx, -hd + backD);
          ctx.lineTo(cx, hd);
          ctx.stroke();
        }
      }
      break;
    }

    case 'ikea_poang': {
      // Bentwood side rails
      const railW = 0.055;
      ctx.fillStyle = item.accentColor || '#C29B6C';
      roundRectPath(ctx, -hw, -hd, railW, d, 0.02);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, hw - railW, -hd, railW, d, 0.02);
      ctx.fill();
      ctx.stroke();
      // Contoured cushion
      ctx.fillStyle = item.color;
      roundRectPath(ctx, -hw + railW, -hd + 0.03, w - railW * 2, d - 0.04, 0.04);
      ctx.fill();
      ctx.stroke();
      // Headrest pillow band
      ctx.beginPath();
      ctx.moveTo(-hw + railW + 0.03, -hd + 0.22);
      ctx.lineTo(hw - railW - 0.03, -hd + 0.22);
      ctx.stroke();
      break;
    }

    case 'ikea_strandmon': {
      // Wingback chair footprint
      const armW = Math.min(0.14, w * 0.17);
      const backD = Math.min(0.24, d * 0.26);
      roundRectPath(ctx, -hw, -hd, w, d, 0.07);
      ctx.fill();
      ctx.stroke();
      // Wingback cheeks & rolled arms
      ctx.fillStyle = item.accentColor || '#8B6524';
      roundRectPath(ctx, -hw, -hd, w, backD, 0.06);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -hw, -hd, armW, d * 0.88, 0.05);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, hw - armW, -hd, armW, d * 0.88, 0.05);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sofa_corner':
    case 'ikea_friheten':
    case 'hoff_sofa_boston': {
      const seatD = Math.min(0.9, d * 0.55);
      const chaiseW = Math.min(0.95, w * 0.38);
      const armW = 0.15;
      const backD = 0.2;
      ctx.beginPath();
      ctx.moveTo(-hw, -hd);
      ctx.lineTo(hw, -hd);
      ctx.lineTo(hw, hd);
      ctx.lineTo(hw - chaiseW, hd);
      ctx.lineTo(hw - chaiseW, -hd + seatD);
      ctx.lineTo(-hw, -hd + seatD);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Backrest
      ctx.fillStyle = item.accentColor || '#475569';
      ctx.fillRect(-hw, -hd, w, backD);
      ctx.strokeRect(-hw, -hd, w, backD);
      ctx.fillRect(-hw, -hd, armW, seatD);
      ctx.strokeRect(-hw, -hd, armW, seatD);
      ctx.fillRect(hw - armW, -hd, armW, d);
      ctx.strokeRect(hw - armW, -hd, armW, d);
      if (item.kind === 'ikea_friheten' || item.kind === 'hoff_sofa_boston') {
        // 3 back cushion seams
        const innerW = w - armW * 2;
        for (let i = 1; i <= 2; i++) {
          const cx = -hw + armW + (innerW * i) / 3;
          ctx.beginPath();
          ctx.moveTo(cx, -hd + backD);
          ctx.lineTo(cx, -hd + seatD);
          ctx.stroke();
        }
      }
      break;
    }

    case 'bed_double':
    case 'ikea_malm_bed':
    case 'hoff_bed_monica':
    case 'bed_single': {
      const hb = item.kind === 'hoff_bed_monica' ? 0.14 : Math.min(0.12, d * 0.08);
      // Frame
      roundRectPath(ctx, -hw, -hd, w, d, item.kind === 'ikea_malm_bed' ? 0.015 : 0.03);
      ctx.fill();
      ctx.stroke();
      // Headboard
      ctx.fillStyle = item.accentColor || '#64748B';
      ctx.fillRect(-hw, -hd, w, hb);
      ctx.strokeRect(-hw, -hd, w, hb);
      // Blanket (lower 65%)
      ctx.fillStyle = item.accentColor || '#94A3B8';
      ctx.globalAlpha = 0.32;
      ctx.fillRect(-hw + 0.04, -hd + d * 0.35, w - 0.08, d * 0.62);
      ctx.globalAlpha = 1;
      ctx.strokeRect(-hw + 0.04, -hd + d * 0.35, w - 0.08, d * 0.62);
      // Pillows
      ctx.fillStyle = '#FFFFFF';
      const pillowCount = item.kind === 'bed_single' ? 1 : 2;
      const pw = (w - 0.18 - (pillowCount - 1) * 0.08) / pillowCount;
      for (let i = 0; i < pillowCount; i++) {
        const px = -hw + 0.09 + i * (pw + 0.08);
        roundRectPath(ctx, px, -hd + hb + 0.06, pw, 0.34, 0.04);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'wardrobe':
    case 'ikea_pax':
    case 'hoff_wardrobe_oscar':
    case 'lemana_wardrobe_larvik':
    case 'lemana_system_larvij':
    case 'bookshelf':
    case 'ikea_kallax':
    case 'lemana_shelf_space':
    case 'lemana_shelf_kub':
    case 'ikea_billy':
    case 'ikea_enhet':
    case 'ikea_vesken':
    case 'lemana_mirror_sensea':
    case 'dresser':
    case 'ikea_malm_dresser':
    case 'ikea_hemnes':
    case 'hoff_dresser_kors':
    case 'nightstand':
    case 'hoff_nightstand_lotta': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.015);
      ctx.fill();
      ctx.stroke();
      if (item.kind === 'wardrobe' || item.kind === 'ikea_pax' || item.kind === 'hoff_wardrobe_oscar') {
        ctx.beginPath();
        ctx.moveTo(-hw + 0.04, 0);
        ctx.lineTo(hw - 0.04, 0);
        ctx.moveTo(0, -hd);
        ctx.lineTo(0, hd);
        ctx.stroke();
      } else if (item.kind === 'lemana_wardrobe_larvik') {
        ctx.beginPath();
        ctx.moveTo(-hw + 0.04, 0);
        ctx.lineTo(hw - 0.04, 0);
        ctx.moveTo(-w / 6, -hd);
        ctx.lineTo(-w / 6, hd);
        ctx.moveTo(w / 6, -hd);
        ctx.lineTo(w / 6, hd);
        ctx.stroke();
      } else if (item.kind === 'lemana_system_larvij') {
        // Open wardrobe grid + hanging rod line
        ctx.beginPath();
        ctx.moveTo(-hw + 0.04, 0);
        ctx.lineTo(hw - 0.04, 0);
        for (const cx of [-w * 0.18, w * 0.18]) {
          ctx.moveTo(cx, -hd);
          ctx.lineTo(cx, hd);
        }
        ctx.stroke();
      } else if (item.kind === 'ikea_kallax' || item.kind === 'lemana_shelf_space' || item.kind === 'lemana_shelf_kub') {
        const cols = item.kind === 'ikea_kallax' ? 4 : 3;
        ctx.strokeRect(-hw + 0.035, -hd + 0.025, w - 0.07, d - 0.05);
        for (let i = 1; i < cols; i++) {
          const cx = -hw + (w * i) / cols;
          ctx.beginPath();
          ctx.moveTo(cx, -hd + 0.025);
          ctx.lineTo(cx, hd - 0.025);
          ctx.stroke();
        }
      } else if (item.kind === 'ikea_malm_dresser' || item.kind === 'ikea_hemnes' || item.kind === 'hoff_dresser_kors') {
        // Double-column drawer dresser
        ctx.beginPath();
        ctx.moveTo(0, -hd);
        ctx.lineTo(0, hd);
        ctx.moveTo(-hw + 0.04, hd - 0.04);
        ctx.lineTo(hw - 0.04, hd - 0.04);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(-hw + 0.04, hd - 0.04);
        ctx.lineTo(hw - 0.04, hd - 0.04);
        ctx.stroke();
      }
      break;
    }

    case 'ikea_alex_desk':
    case 'lemana_desk_loft': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.02);
      ctx.fill();
      ctx.stroke();
      const sideW = Math.min(0.36, w * 0.3);
      ctx.strokeRect(hw - sideW - 0.02, -hd + 0.02, sideW, d - 0.04);
      break;
    }

    case 'tv_stand':
    case 'hoff_wall_olivia': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.02);
      ctx.fill();
      ctx.stroke();
      if (item.kind === 'hoff_wall_olivia') {
        // Side tall vitrine & floating upper section outline
        ctx.strokeRect(-hw + 0.02, -hd + 0.02, w * 0.26, d - 0.04);
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(-hw + w * 0.32, -0.02, w * 0.48, 0.045);
      } else {
        ctx.fillStyle = item.accentColor || '#1E293B';
        ctx.fillRect(-hw * 0.78, -0.03, w * 0.78, 0.05);
      }
      break;
    }

    case 'coffee_table':
    case 'ikea_lack':
    case 'hoff_table_largo':
    case 'dining_table':
    case 'ikea_ekedalen':
    case 'hoff_table_toulouse':
    case 'bar_counter':
    case 'lemana_island_delinia': {
      roundRectPath(ctx, -hw, -hd, w, d, item.kind === 'ikea_lack' ? 0.01 : 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.strokeRect(-hw + 0.05, -hd + 0.05, Math.max(0.04, w - 0.1), Math.max(0.04, d - 0.1));
      ctx.globalAlpha = 1;
      break;
    }

    case 'chair':
    case 'ikea_ingolf':
    case 'hoff_chair_eiffel': {
      roundRectPath(ctx, -hw, -hd, w, d, item.kind === 'hoff_chair_eiffel' ? 0.08 : 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor || '#475569';
      roundRectPath(ctx, -hw, -hd, w, d * 0.22, 0.04);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'ikea_raskog': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.05);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.28;
      roundRectPath(ctx, -hw + 0.035, -hd + 0.035, Math.max(0.05, w - 0.07), Math.max(0.05, d - 0.07), 0.03);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
      break;
    }

    case 'kitchen_counter':
    case 'ikea_metod':
    case 'hoff_kitchen_loft':
    case 'lemana_kitchen_delinia': {
      ctx.fillRect(-hw, -hd, w, d);
      ctx.strokeRect(-hw, -hd, w, d);
      // Sink basin on left third
      const sinkW = Math.min(0.55, w * 0.28);
      const sinkD = d * 0.65;
      ctx.fillStyle = '#E2E8F0';
      roundRectPath(ctx, -hw + 0.22, -sinkD / 2, sinkW, sinkD, 0.03);
      ctx.fill();
      ctx.stroke();
      // Faucet dot
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.arc(-hw + 0.22 + sinkW / 2, -sinkD / 2 + 0.06, 0.025, 0, Math.PI * 2);
      ctx.fill();
      // Cooktop on right side
      const hobW = Math.min(0.56, w * 0.26);
      const hobX = hw - hobW - 0.22;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(hobX, -d * 0.38, hobW, d * 0.76);
      ctx.strokeStyle = '#94A3B8';
      const r = Math.min(0.075, hobW * 0.15);
      for (const bx of [hobX + hobW * 0.3, hobX + hobW * 0.7]) {
        for (const by of [-d * 0.18, d * 0.18]) {
          ctx.beginPath();
          ctx.arc(bx, by, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = strokeColor;
      break;
    }

    case 'lemana_kitchen_sophia': {
      // L-shaped corner kitchen counter (60cm depth along top + right wing)
      const cD = Math.min(0.6, d * 0.42);
      const wingW = Math.min(0.6, w * 0.3);
      ctx.beginPath();
      ctx.moveTo(-hw, -hd);
      ctx.lineTo(hw, -hd);
      ctx.lineTo(hw, hd);
      ctx.lineTo(hw - wingW, hd);
      ctx.lineTo(hw - wingW, -hd + cD);
      ctx.lineTo(-hw, -hd + cD);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sink on left side of top run
      const sinkW = Math.min(0.52, w * 0.24);
      const sinkD = cD * 0.65;
      ctx.fillStyle = '#E2E8F0';
      roundRectPath(ctx, -hw + 0.25, -hd + (cD - sinkD) / 2, sinkW, sinkD, 0.03);
      ctx.fill();
      ctx.stroke();
      // Cooktop on right wing
      const hobD = Math.min(0.54, d * 0.36);
      const hobY = hd - hobD - 0.22;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(hw - wingW * 0.88, hobY, wingW * 0.76, hobD);
      ctx.strokeStyle = '#94A3B8';
      const r = Math.min(0.07, wingW * 0.14);
      for (const bx of [hw - wingW * 0.68, hw - wingW * 0.32]) {
        for (const by of [hobY + hobD * 0.3, hobY + hobD * 0.7]) {
          ctx.beginPath();
          ctx.arc(bx, by, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = strokeColor;
      break;
    }

    case 'fridge': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-hw + 0.06, hd - 0.05);
      ctx.lineTo(hw - 0.06, hd - 0.05);
      ctx.stroke();
      break;
    }

    case 'stove': {
      ctx.fillRect(-hw, -hd, w, d);
      ctx.strokeRect(-hw, -hd, w, d);
      ctx.fillStyle = item.accentColor || '#1E293B';
      ctx.fillRect(-hw + 0.04, -hd + 0.04, w - 0.08, d - 0.08);
      ctx.strokeStyle = '#94A3B8';
      for (const bx of [-w * 0.2, w * 0.2]) {
        for (const by of [-d * 0.2, d * 0.2]) {
          ctx.beginPath();
          ctx.arc(bx, by, Math.min(w, d) * 0.12, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      break;
    }

    case 'bathtub':
    case 'lemana_bath_sensea': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.06);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      roundRectPath(ctx, -hw + 0.08, -hd + 0.08, w - 0.16, d - 0.16, 0.12);
      ctx.fill();
      ctx.stroke();
      // Drain
      ctx.beginPath();
      ctx.arc(hw - 0.22, 0, 0.03, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'shower':
    case 'lemana_shower_sensea': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.04);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(-hw + 0.05, -hd + 0.05, w - 0.1, d - 0.1);
      ctx.strokeRect(-hw + 0.05, -hd + 0.05, w - 0.1, d - 0.1);
      ctx.beginPath();
      ctx.moveTo(-hw + 0.05, -hd + 0.05);
      ctx.lineTo(hw - 0.05, hd - 0.05);
      ctx.moveTo(hw - 0.05, -hd + 0.05);
      ctx.lineTo(-hw + 0.05, hd - 0.05);
      ctx.stroke();
      break;
    }

    case 'toilet':
    case 'lemana_toilet_sensea': {
      // Tank/cistern at -hd
      const tankD = item.kind === 'lemana_toilet_sensea' ? d * 0.18 : d * 0.28;
      roundRectPath(ctx, -hw, -hd, w, tankD, 0.02);
      ctx.fill();
      ctx.stroke();
      // Oval bowl
      ctx.beginPath();
      ctx.ellipse(0, -hd + tankD + (d - tankD) * 0.5, w * 0.44, (d - tankD) * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sink_vanity':
    case 'ikea_godmorgon':
    case 'hoff_vanity_ameli':
    case 'lemana_vanity_sensea': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.025);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      if (item.kind === 'ikea_godmorgon' || item.kind === 'lemana_vanity_sensea') {
        roundRectPath(ctx, -w * 0.36, -d * 0.3, w * 0.72, d * 0.64, 0.03);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0.02, w * 0.34, d * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.arc(0, -hd + 0.07, 0.025, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'washer': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(w, d) * 0.32, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}
