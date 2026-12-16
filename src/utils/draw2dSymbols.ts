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
 * Front faces +Y; back faces -Y.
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
    case 'rug':
    case 'lemana_rug_scandi': {
      ctx.fillStyle = item.color;
      ctx.globalAlpha = 0.72;
      roundRectPath(ctx, -hw, -hd, w, d, 0.03);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = item.accentColor || '#94A3B8';
      ctx.stroke();
      ctx.lineWidth = 0.01;
      ctx.strokeRect(-hw + 0.08, -hd + 0.08, Math.max(0.05, w - 0.16), Math.max(0.05, d - 0.16));
      break;
    }

    case 'lemana_rug_round': {
      const rx = hw;
      const ry = hd;
      ctx.fillStyle = item.color;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = item.accentColor || '#94A3B8';
      ctx.stroke();
      ctx.lineWidth = 0.01;
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(0.05, rx - 0.09), Math.max(0.05, ry - 0.09), 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'sofa_3':
    case 'hoff_sofa_monreal':
    case 'hoff_sofa_amsterdam':
    case 'hoff_sofa_loft_velvet':
    case 'armchair':
    case 'hoff_chair_oslo': {
      const armW = Math.min(0.16, w * 0.15);
      const backD = Math.min(0.22, d * 0.25);
      roundRectPath(ctx, -hw, -hd, w, d, 0.04);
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
      if (
        item.kind === 'sofa_3' ||
        item.kind === 'hoff_sofa_monreal' ||
        item.kind === 'hoff_sofa_amsterdam' ||
        item.kind === 'hoff_sofa_loft_velvet'
      ) {
        const count = item.kind === 'hoff_sofa_loft_velvet' ? 2 : 3;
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

    case 'hoff_chair_berg': {
      const armW = Math.min(0.14, w * 0.17);
      const backD = Math.min(0.24, d * 0.26);
      roundRectPath(ctx, -hw, -hd, w, d, 0.07);
      ctx.fill();
      ctx.stroke();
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

    case 'hoff_pouf_velvet': {
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hd, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = item.accentColor || '#8B7E70';
      ctx.lineWidth = 0.01;
      ctx.beginPath();
      ctx.ellipse(0, 0, hw * 0.7, hd * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'sofa_corner':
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
      ctx.fillStyle = item.accentColor || '#475569';
      ctx.fillRect(-hw, -hd, w, backD);
      ctx.strokeRect(-hw, -hd, w, backD);
      ctx.fillRect(-hw, -hd, armW, seatD);
      ctx.strokeRect(-hw, -hd, armW, seatD);
      ctx.fillRect(hw - armW, -hd, armW, d);
      ctx.strokeRect(hw - armW, -hd, armW, d);
      if (item.kind === 'hoff_sofa_boston') {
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

    case 'hoff_sofa_piter_u': {
      const seatD = Math.min(0.9, d * 0.54);
      const wingW = Math.min(0.88, w * 0.28);
      const backD = 0.2;
      const armW = 0.14;
      ctx.beginPath();
      ctx.moveTo(-hw, -hd);
      ctx.lineTo(hw, -hd);
      ctx.lineTo(hw, hd);
      ctx.lineTo(hw - wingW, hd);
      ctx.lineTo(hw - wingW, -hd + seatD);
      ctx.lineTo(-hw + wingW, -hd + seatD);
      ctx.lineTo(-hw + wingW, hd);
      ctx.lineTo(-hw, hd);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor || '#5E5850';
      ctx.fillRect(-hw, -hd, w, backD);
      ctx.strokeRect(-hw, -hd, w, backD);
      ctx.fillRect(-hw, -hd, armW, d);
      ctx.strokeRect(-hw, -hd, armW, d);
      ctx.fillRect(hw - armW, -hd, armW, d);
      ctx.strokeRect(hw - armW, -hd, armW, d);
      break;
    }

    case 'bed_double':
    case 'hoff_bed_monica':
    case 'hoff_bed_ameli_180':
    case 'bed_single':
    case 'hoff_bed_nord_90': {
      const isSingle = item.kind === 'bed_single' || item.kind === 'hoff_bed_nord_90';
      const hb = item.kind === 'hoff_bed_monica' || item.kind === 'hoff_bed_ameli_180' ? 0.14 : Math.min(0.12, d * 0.08);
      roundRectPath(ctx, -hw, -hd, w, d, 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor || '#64748B';
      ctx.fillRect(-hw, -hd, w, hb);
      ctx.strokeRect(-hw, -hd, w, hb);
      ctx.fillStyle = item.accentColor || '#94A3B8';
      ctx.globalAlpha = 0.32;
      ctx.fillRect(-hw + 0.04, -hd + d * 0.35, w - 0.08, d * 0.62);
      ctx.globalAlpha = 1;
      ctx.strokeRect(-hw + 0.04, -hd + d * 0.35, w - 0.08, d * 0.62);
      ctx.fillStyle = '#FFFFFF';
      const pillowCount = isSingle ? 1 : 2;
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
    case 'hoff_wardrobe_oscar':
    case 'hoff_wardrobe_bremen':
    case 'lemana_wardrobe_larvik':
    case 'lemana_wardrobe_luxe_2d':
    case 'lemana_system_larvij':
    case 'bookshelf':
    case 'lemana_shelf_space':
    case 'lemana_shelf_kub':
    case 'lemana_shelf_kub4':
    case 'lemana_rack_loft':
    case 'lemana_mirror_sensea':
    case 'hoff_cabinet_tall_bath':
    case 'lemana_shelf_bath_wire':
    case 'lemana_pantry_delinia':
    case 'dresser':
    case 'hoff_dresser_kors':
    case 'hoff_dresser_bruno':
    case 'lemana_dresser_oak':
    case 'nightstand':
    case 'hoff_nightstand_lotta':
    case 'lemana_nightstand_oak': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.015);
      ctx.fill();
      ctx.stroke();
      if (
        item.kind === 'wardrobe' ||
        item.kind === 'hoff_wardrobe_oscar' ||
        item.kind === 'lemana_wardrobe_luxe_2d'
      ) {
        ctx.beginPath();
        ctx.moveTo(-hw + 0.04, 0);
        ctx.lineTo(hw - 0.04, 0);
        ctx.moveTo(0, -hd);
        ctx.lineTo(0, hd);
        ctx.stroke();
      } else if (item.kind === 'hoff_wardrobe_bremen') {
        ctx.beginPath();
        ctx.moveTo(-hw + 0.04, 0);
        ctx.lineTo(hw - 0.04, 0);
        for (const cx of [-w / 4, 0, w / 4]) {
          ctx.moveTo(cx, -hd);
          ctx.lineTo(cx, hd);
        }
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
        ctx.beginPath();
        ctx.moveTo(-hw + 0.04, 0);
        ctx.lineTo(hw - 0.04, 0);
        for (const cx of [-w * 0.18, w * 0.18]) {
          ctx.moveTo(cx, -hd);
          ctx.lineTo(cx, hd);
        }
        ctx.stroke();
      } else if (
        item.kind === 'lemana_shelf_space' ||
        item.kind === 'lemana_shelf_kub' ||
        item.kind === 'lemana_shelf_kub4'
      ) {
        const cols = item.kind === 'lemana_shelf_kub4' ? 4 : 3;
        ctx.strokeRect(-hw + 0.035, -hd + 0.025, w - 0.07, d - 0.05);
        for (let i = 1; i < cols; i++) {
          const cx = -hw + (w * i) / cols;
          ctx.beginPath();
          ctx.moveTo(cx, -hd + 0.025);
          ctx.lineTo(cx, hd - 0.025);
          ctx.stroke();
        }
      } else if (item.kind === 'hoff_dresser_kors' || item.kind === 'hoff_dresser_bruno') {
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

    case 'lemana_mirror_floor': {
      // Leaning frame + mirror glass face
      roundRectPath(ctx, -hw, -hd, w, d, 0.02);
      ctx.fillStyle = item.accentColor || '#1F2937';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(-hw + 0.03, hd - 0.06, w - 0.06, 0.045);
      break;
    }

    case 'hoff_mirror_led': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.02);
      ctx.fillStyle = '#E0F2FE';
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 0.012;
      ctx.strokeRect(-hw + 0.04, -hd + 0.015, w - 0.08, Math.max(0.02, d - 0.03));
      break;
    }

    case 'lemana_hall_bench':
    case 'hoff_bench_bath':
    case 'hoff_console_hall': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.02);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      for (let i = 1; i <= 3; i++) {
        const y = -hd + (d * i) / 4;
        ctx.beginPath();
        ctx.moveTo(-hw + 0.04, y);
        ctx.lineTo(hw - 0.04, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }

    case 'lemana_desk_loft':
    case 'lemana_desk_scandi':
    case 'lemana_desk_compact':
    case 'hoff_vanity_table_marta': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.02);
      ctx.fill();
      ctx.stroke();
      if (item.kind === 'lemana_desk_scandi' || item.kind === 'lemana_desk_loft') {
        const sideW = Math.min(0.36, w * 0.28);
        ctx.strokeRect(hw - sideW - 0.02, -hd + 0.02, sideW, d - 0.04);
      } else if (item.kind === 'hoff_vanity_table_marta') {
        // Mirror strip along back edge
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(-w * 0.28, -hd + 0.02, w * 0.56, 0.04);
        ctx.strokeRect(-w * 0.28, -hd + 0.02, w * 0.56, 0.04);
      }
      break;
    }

    case 'tv_stand':
    case 'hoff_wall_olivia':
    case 'hoff_tv_vienna':
    case 'lemana_tv_nord': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.02);
      ctx.fill();
      ctx.stroke();
      if (item.kind === 'hoff_wall_olivia') {
        ctx.strokeRect(-hw + 0.02, -hd + 0.02, w * 0.26, d - 0.04);
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(-hw + w * 0.32, -0.02, w * 0.48, 0.045);
      } else {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(-hw * 0.78, -0.03, w * 0.78, 0.05);
      }
      break;
    }

    case 'hoff_table_round_milan':
    case 'hoff_table_round_rim': {
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hd, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(0.05, hw - 0.06), Math.max(0.05, hd - 0.06), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }

    case 'coffee_table':
    case 'hoff_table_largo':
    case 'dining_table':
    case 'hoff_table_toulouse':
    case 'hoff_table_compact':
    case 'bar_counter':
    case 'lemana_bar_delinia':
    case 'lemana_island_delinia': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.strokeRect(-hw + 0.05, -hd + 0.05, Math.max(0.04, w - 0.1), Math.max(0.04, d - 0.1));
      ctx.globalAlpha = 1;
      break;
    }

    case 'chair':
    case 'hoff_chair_eiffel':
    case 'hoff_chair_velvet': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor || '#475569';
      roundRectPath(ctx, -hw, -hd, w, d * 0.24, 0.04);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'hoff_barstool_loft': {
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hd, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.accentColor || '#1F2937';
      ctx.beginPath();
      ctx.arc(0, -hd * 0.55, hw * 0.35, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'lemana_cart_kitchen':
    case 'hoff_basket_laundry': {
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
    case 'hoff_kitchen_loft':
    case 'hoff_kitchen_provence':
    case 'lemana_kitchen_delinia':
    case 'lemana_kitchen_delinia_300': {
      ctx.fillRect(-hw, -hd, w, d);
      ctx.strokeRect(-hw, -hd, w, d);
      const sinkW = Math.min(0.55, w * 0.28);
      const sinkD = d * 0.65;
      ctx.fillStyle = '#E2E8F0';
      roundRectPath(ctx, -hw + 0.22, -sinkD / 2, sinkW, sinkD, 0.03);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.arc(-hw + 0.22 + sinkW / 2, -sinkD / 2 + 0.06, 0.025, 0, Math.PI * 2);
      ctx.fill();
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
      const sinkW = Math.min(0.52, w * 0.24);
      const sinkD = cD * 0.65;
      ctx.fillStyle = '#E2E8F0';
      roundRectPath(ctx, -hw + 0.25, -hd + (cD - sinkD) / 2, sinkW, sinkD, 0.03);
      ctx.fill();
      ctx.stroke();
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

    case 'fridge':
    case 'lemana_fridge_builtin': {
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
    case 'lemana_bath_sensea':
    case 'lemana_bath_sensea_150': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.06);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      roundRectPath(ctx, -hw + 0.08, -hd + 0.08, w - 0.16, d - 0.16, 0.12);
      ctx.fill();
      ctx.stroke();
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

    case 'lemana_shower_walkin': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.02);
      ctx.fillStyle = '#E0F2FE';
      ctx.fill();
      ctx.stroke();
      // Black glass partition line along front (+hd) partial screen
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 0.035;
      ctx.beginPath();
      ctx.moveTo(-hw, hd - 0.02);
      ctx.lineTo(hw * 0.45, hd - 0.02);
      ctx.stroke();
      // Linear drain
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 0.015;
      ctx.strokeRect(-hw + 0.08, -hd + 0.08, 0.05, d - 0.16);
      break;
    }

    case 'toilet':
    case 'lemana_toilet_sensea': {
      const tankD = item.kind === 'lemana_toilet_sensea' ? d * 0.18 : d * 0.28;
      roundRectPath(ctx, -hw, -hd, w, tankD, 0.02);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -hd + tankD + (d - tankD) * 0.5, w * 0.44, (d - tankD) * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sink_vanity':
    case 'hoff_vanity_ameli':
    case 'hoff_vanity_compact_60':
    case 'lemana_vanity_sensea':
    case 'lemana_vanity_sensea_100': {
      roundRectPath(ctx, -hw, -hd, w, d, 0.025);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      if (item.kind === 'lemana_vanity_sensea' || item.kind === 'lemana_vanity_sensea_100') {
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
