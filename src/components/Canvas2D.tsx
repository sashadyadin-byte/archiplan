import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  DetectedRoom,
  FloorPlan,
  FurnitureTemplate,
  Opening,
  Point2D,
  SelectionTarget,
  ToolType,
  Wall,
} from '../types/planner';
import {
  clamp,
  dist,
  formatLength,
  pointInPolygon,
  pointInRotatedRect,
  projectPointOnSegment,
  snapPoint,
} from '../utils/geometry';
import { drawFurniture2D } from '../utils/draw2dSymbols';

export interface Canvas2DHandle {
  exportPng: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  dropAtClientPoint: (template: FurnitureTemplate, clientX: number, clientY: number) => boolean;
}

interface Canvas2DProps {
  plan: FloorPlan;
  rooms: DetectedRoom[];
  tool: ToolType;
  snapEnabled: boolean;
  unit: 'm' | 'cm';
  selection: SelectionTarget;
  onSelect: (sel: SelectionTarget) => void;
  onAddWall: (start: Point2D, end: Point2D) => void;
  onAddRoom: (x1: number, y1: number, x2: number, y2: number) => void;
  onAddOpening: (wallId: string, type: 'door' | 'window', position: number) => void;
  onUpdateWall: (wallId: string, start: Point2D, end: Point2D, commit?: boolean) => void;
  onResizeWallLength: (wallId: string, newLengthMeters: number) => void;
  onMoveOpening: (openingId: string, wallId: string, position: number, commit?: boolean) => void;
  onUpdateFurniture: (
    id: string,
    patch: Partial<{ x: number; y: number; width: number; depth: number; rotation: number }>,
    commit?: boolean
  ) => void;
  onDropFurniture: (template: FurnitureTemplate, x: number, y: number) => void;
  onToolResetToSelect: () => void;
  onZoomChange: (zoomPercent: number) => void;
}

interface DimLabelHitbox {
  wallId: string;
  cx: number;
  cy: number;
  w: number;
  h: number;
  lengthMeters: number;
}

type DragAction =
  | {
      kind: 'pan';
      startScreenX: number;
      startScreenY: number;
      startPanX: number;
      startPanY: number;
      pendingRoomTap?: string | null;
      pendingClearTap?: boolean;
      moved: boolean;
    }
  | {
      kind: 'wall_touch_draw';
      startPoint: Point2D;
      startScreenX: number;
      startScreenY: number;
      movedEnough: boolean;
    }
  | { kind: 'opening_place'; openingType: 'door' | 'window' }
  | { kind: 'wall_endpoint'; wallId: string; endType: 'start' | 'end'; origPoint: Point2D; connected: { wallId: string; endType: 'start' | 'end' }[] }
  | { kind: 'wall_body'; wallId: string; startWorld: Point2D; origStart: Point2D; origEnd: Point2D }
  | { kind: 'opening'; openingId: string }
  | { kind: 'furniture_move'; id: string; offsetX: number; offsetY: number }
  | { kind: 'furniture_rotate'; id: string; cx: number; cy: number }
  | { kind: 'furniture_resize'; id: string; cornerIdx: number; cx: number; cy: number; rotation: number; origW: number; origD: number }
  | { kind: 'room_draw'; startWorld: Point2D; currWorld: Point2D };

const BASE_PX_PER_METER = 75;

export const Canvas2D = forwardRef<Canvas2DHandle, Canvas2DProps>(function Canvas2D(
  {
    plan,
    rooms,
    tool,
    snapEnabled,
    unit,
    selection,
    onSelect,
    onAddWall,
    onAddRoom,
    onAddOpening,
    onUpdateWall,
    onResizeWallLength,
    onMoveOpening,
    onUpdateFurniture,
    onDropFurniture,
    onToolResetToSelect,
    onZoomChange,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Camera state: pan in screen px from canvas center, scale in px/meter
  const viewRef = useRef({ panX: 0, panY: 0, scale: BASE_PX_PER_METER });
  const [spacePressed, setSpacePressed] = useState(false);

  // Wall drawing chain state
  const [wallStart, setWallStart] = useState<Point2D | null>(null);
  const [cursorWorld, setCursorWorld] = useState<Point2D | null>(null);
  const [snapIndicator, setSnapIndicator] = useState<{ point: Point2D; kind: 'vertex' | 'edge' | 'grid' } | null>(null);
  const [openingPreview, setOpeningPreview] = useState<{ wall: Wall; t: number; type: 'door' | 'window' } | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<SelectionTarget>(null);
  const [hoveredDimWallId, setHoveredDimWallId] = useState<string | null>(null);

  // Inline dimension editor state
  const [dimEdit, setDimEdit] = useState<{
    wallId: string;
    screenX: number;
    screenY: number;
    value: string;
  } | null>(null);
  const dimInputRef = useRef<HTMLInputElement | null>(null);

  const dragRef = useRef<DragAction | null>(null);
  const activePointersRef = useRef<Map<number, { sx: number; sy: number; pointerType: string }>>(
    new Map()
  );
  const pinchRef = useRef<{
    startDist: number;
    startScale: number;
    midWorld: Point2D;
  } | null>(null);
  const wallTouchStartTimeRef = useRef<number>(0);
  const dimHitboxesRef = useRef<DimLabelHitbox[]>([]);
  const [, forceRedrawTick] = useState(0);

  const triggerDraw = useCallback(() => {
    forceRedrawTick((t) => (t + 1) % 100000);
  }, []);

  // Coordinate transforms
  const screenToWorld = useCallback((sx: number, sy: number): Point2D => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width / 2 + viewRef.current.panX;
    const cy = rect.height / 2 + viewRef.current.panY;
    return {
      x: (sx - cx) / viewRef.current.scale,
      y: (sy - cy) / viewRef.current.scale,
    };
  }, []);

  const worldToScreen = useCallback((wx: number, wy: number): Point2D => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width / 2 + viewRef.current.panX;
    const cy = rect.height / 2 + viewRef.current.panY;
    return {
      x: cx + wx * viewRef.current.scale,
      y: cy + wy * viewRef.current.scale,
    };
  }, []);

  // Snap helper: vertices -> wall segments -> 10cm grid
  const computeSnappedPoint = useCallback(
    (raw: Point2D, ignoreWallId?: string): { point: Point2D; kind: 'vertex' | 'edge' | 'grid' } => {
      const scale = viewRef.current.scale;
      const vertexThresh = 14 / scale;
      const edgeThresh = 10 / scale;

      for (const w of plan.walls) {
        if (w.id === ignoreWallId) continue;
        if (dist(raw, w.start) < vertexThresh) {
          return { point: { ...w.start }, kind: 'vertex' };
        }
        if (dist(raw, w.end) < vertexThresh) {
          return { point: { ...w.end }, kind: 'vertex' };
        }
      }

      for (const w of plan.walls) {
        if (w.id === ignoreWallId) continue;
        const proj = projectPointOnSegment(raw, w.start, w.end);
        if (proj.distance < edgeThresh) {
          const p = snapEnabled ? snapPoint(proj.point, 0.05) : proj.point;
          // Project back cleanly onto wall line
          const reProj = projectPointOnSegment(p, w.start, w.end);
          return {
            point: {
              x: Number(reProj.point.x.toFixed(3)),
              y: Number(reProj.point.y.toFixed(3)),
            },
            kind: 'edge',
          };
        }
      }

      if (snapEnabled) {
        return { point: snapPoint(raw, 0.1), kind: 'grid' };
      }
      return { point: { x: Number(raw.x.toFixed(3)), y: Number(raw.y.toFixed(3)) }, kind: 'grid' };
    },
    [plan.walls, snapEnabled]
  );

  // Imperative actions (zoom, reset, PNG export)
  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => {
        viewRef.current.scale = clamp(viewRef.current.scale * 1.2, 25, 280);
        onZoomChange(Math.round((viewRef.current.scale / BASE_PX_PER_METER) * 100));
        triggerDraw();
      },
      zoomOut: () => {
        viewRef.current.scale = clamp(viewRef.current.scale / 1.2, 25, 280);
        onZoomChange(Math.round((viewRef.current.scale / BASE_PX_PER_METER) * 100));
        triggerDraw();
      },
      resetView: () => {
        viewRef.current = { panX: 0, panY: 0, scale: BASE_PX_PER_METER };
        onZoomChange(100);
        triggerDraw();
      },
      dropAtClientPoint: (template: FurnitureTemplate, clientX: number, clientY: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return false;
        const rect = canvas.getBoundingClientRect();
        if (
          clientX < rect.left ||
          clientX > rect.right ||
          clientY < rect.top ||
          clientY > rect.bottom
        ) {
          return false;
        }
        const sx = clientX - rect.left;
        const sy = clientY - rect.top;
        const world = screenToWorld(sx, sy);
        const snapped = snapEnabled ? snapPoint(world, 0.1) : world;
        onDropFurniture(template, snapped.x, snapped.y);
        return true;
      },
      exportPng: () => {
        const srcCanvas = canvasRef.current;
        if (!srcCanvas) return;
        // Render clean export onto a white offscreen canvas
        const out = document.createElement('canvas');
        out.width = srcCanvas.width;
        out.height = srcCanvas.height;
        const ctx = out.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, out.width, out.height);
        ctx.drawImage(srcCanvas, 0, 0);

        const link = document.createElement('a');
        link.download = `${plan.projectName.replace(/\s+/g, '_') || 'plan'}_2D.png`;
        link.href = out.toDataURL('image/png');
        link.click();
      },
    }),
    [onDropFurniture, onZoomChange, plan.projectName, screenToWorld, snapEnabled, triggerDraw]
  );

  // Keyboard shortcuts for Space panning & Escape cancelling wall chain
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
      } else if (e.code === 'Escape') {
        setWallStart(null);
        setDimEdit(null);
        dragRef.current = null;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Prevent iOS/iPadOS Safari native pinch gesture on the 2D canvas container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const preventGesture = (e: Event) => e.preventDefault();
    el.addEventListener('gesturestart', preventGesture, { passive: false });
    el.addEventListener('gesturechange', preventGesture, { passive: false });
    el.addEventListener('gestureend', preventGesture, { passive: false });
    return () => {
      el.removeEventListener('gesturestart', preventGesture);
      el.removeEventListener('gesturechange', preventGesture);
      el.removeEventListener('gestureend', preventGesture);
    };
  }, []);

  // Reset wall drawing chain when tool changes
  useEffect(() => {
    if (tool !== 'wall') setWallStart(null);
    if (tool !== 'door' && tool !== 'window') setOpeningPreview(null);
  }, [tool]);

  // Focus inline dimension input
  useEffect(() => {
    if (dimEdit && dimInputRef.current) {
      dimInputRef.current.focus();
      dimInputRef.current.select();
    }
  }, [dimEdit]);

  // Draw the entire 2D plan
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Background
    ctx.fillStyle = '#FAFBFC';
    ctx.fillRect(0, 0, width, height);

    const { panX, panY, scale } = viewRef.current;
    const originX = width / 2 + panX;
    const originY = height / 2 + panY;

    // 2. Grid (10 cm minor, 1 m major)
    const minWX = -originX / scale;
    const maxWX = (width - originX) / scale;
    const minWY = -originY / scale;
    const maxWY = (height - originY) / scale;

    if (scale >= 35) {
      ctx.strokeStyle = '#EEF1F5';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const startX = Math.floor(minWX * 10) / 10;
      const startY = Math.floor(minWY * 10) / 10;
      for (let x = startX; x <= maxWX; x += 0.1) {
        const sx = originX + x * scale;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
      }
      for (let y = startY; y <= maxWY; y += 0.1) {
        const sy = originY + y * scale;
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = '#DCE2EA';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.floor(minWX); x <= maxWX; x += 1) {
      const sx = originX + x * scale;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let y = Math.floor(minWY); y <= maxWY; y += 1) {
      const sy = originY + y * scale;
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();

    // Subtle origin crosshair
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(originX - 8, originY);
    ctx.lineTo(originX + 8, originY);
    ctx.moveTo(originX, originY - 8);
    ctx.lineTo(originX, originY + 8);
    ctx.stroke();

    // Switch to world coordinates (meters)
    ctx.save();
    ctx.translate(originX, originY);
    ctx.scale(scale, scale);

    // 3. Rooms floor fills with subtle architectural texture patterns
    for (const room of rooms) {
      if (room.polygon.length < 3) continue;
      const isSelected = selection?.type === 'room' && selection.id === room.id;
      const isHovered = hoveredTarget?.type === 'room' && hoveredTarget.id === room.id;

      ctx.beginPath();
      ctx.moveTo(room.polygon[0].x, room.polygon[0].y);
      for (let i = 1; i < room.polygon.length; i++) {
        ctx.lineTo(room.polygon[i].x, room.polygon[i].y);
      }
      ctx.closePath();

      ctx.fillStyle = room.floorColor;
      ctx.globalAlpha = isSelected ? 0.45 : isHovered ? 0.36 : 0.28;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Subtle texture hatch clipped inside room polygon
      ctx.save();
      ctx.clip();
      let minRx = Infinity, maxRx = -Infinity, minRy = Infinity, maxRy = -Infinity;
      for (const p of room.polygon) {
        if (p.x < minRx) minRx = p.x;
        if (p.x > maxRx) maxRx = p.x;
        if (p.y < minRy) minRy = p.y;
        if (p.y > maxRy) maxRy = p.y;
      }
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.09)';
      ctx.lineWidth = 0.01;
      if (room.floorMaterial === 'tile_light' || room.floorMaterial === 'tile_dark') {
        const step = 0.45;
        ctx.beginPath();
        for (let x = Math.floor(minRx / step) * step; x <= maxRx; x += step) {
          ctx.moveTo(x, minRy);
          ctx.lineTo(x, maxRy);
        }
        for (let y = Math.floor(minRy / step) * step; y <= maxRy; y += step) {
          ctx.moveTo(minRx, y);
          ctx.lineTo(maxRx, y);
        }
        ctx.stroke();
      } else if (room.floorMaterial === 'laminate_light' || room.floorMaterial === 'parquet_oak') {
        const step = room.floorMaterial === 'parquet_oak' ? 0.16 : 0.22;
        ctx.beginPath();
        for (let y = Math.floor(minRy / step) * step; y <= maxRy; y += step) {
          ctx.moveTo(minRx, y);
          ctx.lineTo(maxRx, y);
        }
        ctx.stroke();
      } else if (room.floorMaterial === 'linoleum') {
        const step = 0.55;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.06)';
        ctx.beginPath();
        for (let x = Math.floor(minRx / step) * step; x <= maxRx; x += step) {
          ctx.moveTo(x, minRy);
          ctx.lineTo(x, maxRy);
        }
        ctx.stroke();
      } else if (room.floorMaterial === 'carpet_beige') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
        for (let x = Math.floor(minRx * 5) / 5; x <= maxRx; x += 0.22) {
          for (let y = Math.floor(minRy * 5) / 5; y <= maxRy; y += 0.22) {
            ctx.fillRect(x, y, 0.02, 0.02);
          }
        }
      }
      ctx.restore();

      if (isSelected) {
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 0.03;
        ctx.setLineDash([0.08, 0.06]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 4. Furniture (rugs first, then rest)
    const isRug = (k: string) =>
      k === 'rug' || k === 'lemana_rug_scandi' || k === 'lemana_rug_round';
    const sortedFurniture = [...plan.furniture].sort((a, b) =>
      isRug(a.kind) && !isRug(b.kind) ? -1 : isRug(b.kind) && !isRug(a.kind) ? 1 : 0
    );

    for (const item of sortedFurniture) {
      const isSelected = selection?.type === 'furniture' && selection.id === item.id;
      const isHovered = hoveredTarget?.type === 'furniture' && hoveredTarget.id === item.id;
      drawFurniture2D(ctx, item, isSelected, isHovered);
    }

    // 5. Walls
    for (const wall of plan.walls) {
      const isSelected = selection?.type === 'wall' && selection.id === wall.id;
      const isHovered = hoveredTarget?.type === 'wall' && hoveredTarget.id === wall.id;

      const dx = wall.end.x - wall.start.x;
      const dy = wall.end.y - wall.start.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-4) continue;
      const angle = Math.atan2(dy, dx);

      ctx.save();
      ctx.translate(wall.start.x, wall.start.y);
      ctx.rotate(angle);

      // Wall body
      ctx.fillStyle = isSelected ? '#DBEAFE' : isHovered ? '#E2E8F0' : '#334155';
      ctx.strokeStyle = isSelected ? '#2563EB' : '#1E293B';
      ctx.lineWidth = 0.018;
      ctx.fillRect(0, -wall.thickness / 2, len, wall.thickness);
      ctx.strokeRect(0, -wall.thickness / 2, len, wall.thickness);

      // Subtle inner finish color strip if customized
      const hasCustomFinish =
        (wall.material && wall.material !== 'paint') ||
        (wall.color && wall.color.toUpperCase() !== '#F5F3EE');
      if (hasCustomFinish && !isSelected) {
        ctx.fillStyle = wall.color || '#F5F3EE';
        ctx.globalAlpha = 0.85;
        const innerH = Math.max(0.03, wall.thickness * 0.36);
        ctx.fillRect(0.02, -innerH / 2, Math.max(0.02, len - 0.04), innerH);
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    }

    // Wall endpoint caps for clean joints
    for (const wall of plan.walls) {
      const isSelected = selection?.type === 'wall' && selection.id === wall.id;
      ctx.fillStyle = isSelected ? '#2563EB' : '#334155';
      for (const pt of [wall.start, wall.end]) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, wall.thickness / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Openings (doors & windows) on walls
    const drawOpening2D = (op: Opening, isPreview = false) => {
      const wall = plan.walls.find((w) => w.id === op.wallId);
      if (!wall) return;
      const dx = wall.end.x - wall.start.x;
      const dy = wall.end.y - wall.start.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.1) return;
      const angle = Math.atan2(dy, dx);
      const centerDist = op.position * len;
      const isSelected = !isPreview && selection?.type === 'opening' && selection.id === op.id;
      const isHovered = !isPreview && hoveredTarget?.type === 'opening' && hoveredTarget.id === op.id;

      ctx.save();
      ctx.translate(wall.start.x, wall.start.y);
      ctx.rotate(angle);
      ctx.translate(centerDist, 0);

      if (isPreview) ctx.globalAlpha = 0.65;

      // Cut gap over wall
      ctx.fillStyle = '#FAFBFC';
      ctx.fillRect(-op.width / 2, -wall.thickness / 2 - 0.015, op.width, wall.thickness + 0.03);

      const accent = isSelected ? '#2563EB' : isHovered ? '#3B82F6' : '#0F172A';

      if (op.type === 'window') {
        // Window frame & glass lines
        ctx.strokeStyle = accent;
        ctx.lineWidth = 0.016;
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(-op.width / 2, -wall.thickness * 0.35, op.width, wall.thickness * 0.7);
        ctx.strokeRect(-op.width / 2, -wall.thickness * 0.35, op.width, wall.thickness * 0.7);

        // Center glazing line
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 0.014;
        ctx.beginPath();
        ctx.moveTo(-op.width / 2, 0);
        ctx.lineTo(op.width / 2, 0);
        ctx.stroke();
      } else {
        // Door jambs
        ctx.fillStyle = accent;
        ctx.fillRect(-op.width / 2, -wall.thickness / 2, 0.04, wall.thickness);
        ctx.fillRect(op.width / 2 - 0.04, -wall.thickness / 2, 0.04, wall.thickness);

        // Door leaf & swing arc
        const hingeX = op.hinge === 'left' ? -op.width / 2 : op.width / 2;
        const swingDir = op.swing; // +1 or -1 perpendicular
        const leafLen = op.width;

        ctx.strokeStyle = accent;
        ctx.lineWidth = 0.022;
        ctx.beginPath();
        ctx.moveTo(hingeX, 0);
        ctx.lineTo(hingeX, swingDir * leafLen);
        ctx.stroke();

        // Swing arc (90 deg)
        ctx.strokeStyle = isSelected ? '#2563EB' : '#64748B';
        ctx.lineWidth = 0.012;
        ctx.setLineDash([0.04, 0.04]);
        ctx.beginPath();
        if (op.hinge === 'left') {
          if (swingDir > 0) {
            ctx.arc(hingeX, 0, leafLen, 0, Math.PI / 2, false);
          } else {
            ctx.arc(hingeX, 0, leafLen, -Math.PI / 2, 0, false);
          }
        } else {
          if (swingDir > 0) {
            ctx.arc(hingeX, 0, leafLen, Math.PI / 2, Math.PI, false);
          } else {
            ctx.arc(hingeX, 0, leafLen, Math.PI, Math.PI * 1.5, false);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    };

    for (const op of plan.openings) {
      drawOpening2D(op, false);
    }

    if (openingPreview) {
      drawOpening2D(
        {
          id: 'preview',
          wallId: openingPreview.wall.id,
          type: openingPreview.type,
          position: openingPreview.t,
          width: openingPreview.type === 'door' ? 0.9 : 1.4,
          height: openingPreview.type === 'door' ? 2.1 : 1.4,
          sillHeight: openingPreview.type === 'door' ? 0 : 0.85,
          hinge: 'left',
          swing: 1,
          color: '#FFFFFF',
        },
        true
      );
    }

    // 7. Wall endpoint handles if a wall is selected
    if (selection?.type === 'wall') {
      const w = plan.walls.find((x) => x.id === selection.id);
      if (w) {
        for (const pt of [w.start, w.end]) {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#2563EB';
          ctx.lineWidth = 0.025;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // 8. Furniture selection gizmo (resize corners + rotation handle)
    if (selection?.type === 'furniture') {
      const item = plan.furniture.find((f) => f.id === selection.id);
      if (item) {
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate((item.rotation * Math.PI) / 180);

        const hw = item.width / 2;
        const hd = item.depth / 2;

        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 0.018;
        ctx.setLineDash([0.05, 0.04]);
        ctx.strokeRect(-hw - 0.03, -hd - 0.03, item.width + 0.06, item.depth + 0.06);
        ctx.setLineDash([]);

        // Corner resize handles
        const corners = [
          [-hw, -hd],
          [hw, -hd],
          [hw, hd],
          [-hw, hd],
        ];
        const handleR = 6 / scale;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 2 / scale;
        for (const [cx, cy] of corners) {
          ctx.fillRect(cx - handleR, cy - handleR, handleR * 2, handleR * 2);
          ctx.strokeRect(cx - handleR, cy - handleR, handleR * 2, handleR * 2);
        }

        // Rotation handle above top edge
        const rotDist = hd + 24 / scale;
        ctx.beginPath();
        ctx.moveTo(0, -hd - 0.03);
        ctx.lineTo(0, -rotDist);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, -rotDist, 6 / scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
      }
    }

    // 9. Active wall drawing preview
    if (tool === 'wall' && wallStart && cursorWorld) {
      ctx.save();
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = plan.defaultWallThickness;
      ctx.globalAlpha = 0.45;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(wallStart.x, wallStart.y);
      ctx.lineTo(cursorWorld.x, cursorWorld.y);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.lineWidth = 0.02;
      ctx.beginPath();
      ctx.moveTo(wallStart.x, wallStart.y);
      ctx.lineTo(cursorWorld.x, cursorWorld.y);
      ctx.stroke();
      ctx.restore();
    }

    // 10. Active room rectangle drawing preview
    if (dragRef.current?.kind === 'room_draw') {
      const { startWorld, currWorld } = dragRef.current;
      const rx = Math.min(startWorld.x, currWorld.x);
      const ry = Math.min(startWorld.y, currWorld.y);
      const rw = Math.abs(currWorld.x - startWorld.x);
      const rd = Math.abs(currWorld.y - startWorld.y);

      ctx.fillStyle = 'rgba(37, 99, 235, 0.1)';
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 0.025;
      ctx.fillRect(rx, ry, rw, rd);
      ctx.strokeRect(rx, ry, rw, rd);
    }

    // Snap indicator dot
    if (snapIndicator && (tool === 'wall' || tool === 'room' || dragRef.current?.kind === 'wall_endpoint')) {
      ctx.save();
      ctx.fillStyle = snapIndicator.kind === 'vertex' ? '#16A34A' : '#2563EB';
      ctx.beginPath();
      ctx.arc(snapIndicator.point.x, snapIndicator.point.y, 5 / scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore(); // exit world space back to CSS pixel space

    // 11. Screen-space crisp labels (room names & areas, wall dimensions, furniture dimensions)
    // Room labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const room of rooms) {
      const sc = worldToScreen(room.centroid.x, room.centroid.y);
      const isSelected = selection?.type === 'room' && selection.id === room.id;

      ctx.font = '600 13px "Inter", sans-serif';
      const nameW = ctx.measureText(room.name).width;
      const areaStr = `${room.area.toFixed(1)} м²`;
      ctx.font = '500 11.5px "JetBrains Mono", monospace';
      const areaW = ctx.measureText(areaStr).width;
      const boxW = Math.max(nameW, areaW) + 20;
      const boxH = 40;

      ctx.fillStyle = isSelected ? 'rgba(239, 246, 255, 0.95)' : 'rgba(255, 255, 255, 0.88)';
      ctx.strokeStyle = isSelected ? '#2563EB' : 'rgba(15, 23, 42, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(sc.x - boxW / 2, sc.y - boxH / 2, boxW, boxH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '600 12.5px "Inter", sans-serif';
      ctx.fillText(room.name, sc.x, sc.y - 8);

      ctx.fillStyle = '#475569';
      ctx.font = '500 11.5px "JetBrains Mono", monospace';
      ctx.fillText(areaStr, sc.x, sc.y + 10);
    }

    // Wall dimension labels (clickable!)
    const hitboxes: DimLabelHitbox[] = [];
    for (const wall of plan.walls) {
      const len = dist(wall.start, wall.end);
      if (len < 0.25) continue;

      const sA = worldToScreen(wall.start.x, wall.start.y);
      const sB = worldToScreen(wall.end.x, wall.end.y);
      const screenLen = Math.hypot(sB.x - sA.x, sB.y - sA.y);
      if (screenLen < 36) continue;

      const dx = sB.x - sA.x;
      const dy = sB.y - sA.y;
      const nx = -dy / screenLen;
      const ny = dx / screenLen;
      const offset = 16;
      const mx = (sA.x + sB.x) / 2 + nx * offset;
      const my = (sA.y + sB.y) / 2 + ny * offset;

      const label = formatLength(len, unit);
      ctx.font = '500 11px "JetBrains Mono", monospace';
      const tw = ctx.measureText(label).width;
      const bw = tw + 12;
      const bh = 20;

      const isWallSel = selection?.type === 'wall' && selection.id === wall.id;
      const isDimHover = hoveredDimWallId === wall.id;

      ctx.fillStyle = isDimHover
        ? '#EFF6FF'
        : isWallSel
          ? '#DBEAFE'
          : 'rgba(255, 255, 255, 0.92)';
      ctx.strokeStyle = isDimHover || isWallSel ? '#2563EB' : 'rgba(15, 23, 42, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(mx - bw / 2, my - bh / 2, bw, bh, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isDimHover || isWallSel ? '#1D4ED8' : '#1E293B';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, mx, my + 0.5);

      hitboxes.push({
        wallId: wall.id,
        cx: mx,
        cy: my,
        w: bw,
        h: bh,
        lengthMeters: len,
      });
    }
    dimHitboxesRef.current = hitboxes;

    // Selected furniture dimensions readout
    if (selection?.type === 'furniture') {
      const item = plan.furniture.find((f) => f.id === selection.id);
      if (item) {
        const sc = worldToScreen(item.x, item.y);
        const dimText = `${formatLength(item.width, unit)} × ${formatLength(item.depth, unit)} · ${Math.round(item.rotation)}°`;
        ctx.font = '500 11px "JetBrains Mono", monospace';
        const tw = ctx.measureText(dimText).width;
        const bw = tw + 16;
        const bh = 22;
        const ty = sc.y + (item.depth * scale) / 2 + 22;

        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.roundRect(sc.x - bw / 2, ty - bh / 2, bw, bh, 4);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(dimText, sc.x, ty + 0.5);
      }
    }

    // Active wall drawing live readout
    if (tool === 'wall' && wallStart && cursorWorld) {
      const len = dist(wallStart, cursorWorld);
      const sA = worldToScreen(wallStart.x, wallStart.y);
      const sB = worldToScreen(cursorWorld.x, cursorWorld.y);
      const ang = Math.round((Math.atan2(cursorWorld.y - wallStart.y, cursorWorld.x - wallStart.x) * 180) / Math.PI);
      const text = `${formatLength(len, unit)} · ${ang}°`;
      const mx = (sA.x + sB.x) / 2;
      const my = (sA.y + sB.y) / 2 - 20;

      ctx.font = '600 12px "JetBrains Mono", monospace';
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.roundRect(mx - tw / 2 - 8, my - 12, tw + 16, 24, 5);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, mx, my);
    }

    // Active room draw live readout
    if (dragRef.current?.kind === 'room_draw') {
      const { startWorld, currWorld } = dragRef.current;
      const rw = Math.abs(currWorld.x - startWorld.x);
      const rd = Math.abs(currWorld.y - startWorld.y);
      const area = rw * rd;
      const sc = worldToScreen(
        (startWorld.x + currWorld.x) / 2,
        (startWorld.y + currWorld.y) / 2
      );
      const text = `${formatLength(rw, unit)} × ${formatLength(rd, unit)} (${area.toFixed(1)} м²)`;
      ctx.font = '600 12px "JetBrains Mono", monospace';
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.roundRect(sc.x - tw / 2 - 10, sc.y - 13, tw + 20, 26, 6);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, sc.x, sc.y);
    }

    ctx.restore();
  });

  // Resize observer to redraw when window/sidebar changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => triggerDraw());
    ro.observe(container);
    return () => ro.disconnect();
  }, [triggerDraw]);

  // Hit-testing in world coordinates (expands tolerances automatically for touch)
  const hitTest = useCallback(
    (sx: number, sy: number, world: Point2D, isTouch = false) => {
      const scale = viewRef.current.scale;
      const handleRadius = (isTouch ? 24 : 12) / scale;
      const dimPad = isTouch ? 10 : 0;

      // 1. Selected furniture handles (rotate or resize corners)
      if (selection?.type === 'furniture') {
        const item = plan.furniture.find((f) => f.id === selection.id);
        if (item) {
          const rad = (-item.rotation * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const dx = world.x - item.x;
          const dy = world.y - item.y;
          const lx = dx * cos - dy * sin;
          const ly = dx * sin + dy * cos;
          const hw = item.width / 2;
          const hd = item.depth / 2;

          // Rotate handle
          const rotY = -hd - 24 / scale;
          if (Math.hypot(lx, ly - rotY) <= handleRadius) {
            return { type: 'furniture_rotate' as const, item };
          }
          // Corner handles
          const corners = [
            [-hw, -hd],
            [hw, -hd],
            [hw, hd],
            [-hw, hd],
          ];
          for (let i = 0; i < 4; i++) {
            if (Math.hypot(lx - corners[i][0], ly - corners[i][1]) <= handleRadius) {
              return { type: 'furniture_resize' as const, item, cornerIdx: i };
            }
          }
        }
      }

      // 2. Dimension labels
      for (const box of dimHitboxesRef.current) {
        if (
          Math.abs(sx - box.cx) <= box.w / 2 + dimPad &&
          Math.abs(sy - box.cy) <= box.h / 2 + dimPad
        ) {
          return { type: 'dim_label' as const, box };
        }
      }

      // 3. Wall endpoints of selected wall
      if (selection?.type === 'wall') {
        const w = plan.walls.find((x) => x.id === selection.id);
        if (w) {
          if (dist(world, w.start) <= handleRadius) {
            return { type: 'wall_endpoint' as const, wall: w, endType: 'start' as const };
          }
          if (dist(world, w.end) <= handleRadius) {
            return { type: 'wall_endpoint' as const, wall: w, endType: 'end' as const };
          }
        }
      }

      // 4. Openings (doors & windows)
      for (const op of plan.openings) {
        const wall = plan.walls.find((w) => w.id === op.wallId);
        if (!wall) continue;
        const cx = wall.start.x + (wall.end.x - wall.start.x) * op.position;
        const cy = wall.start.y + (wall.end.y - wall.start.y) * op.position;
        const wAngle = (Math.atan2(wall.end.y - wall.start.y, wall.end.x - wall.start.x) * 180) / Math.PI;
        const extraTouch = isTouch ? 0.16 : 0;
        if (
          pointInRotatedRect(
            world,
            cx,
            cy,
            op.width + 0.1 + extraTouch,
            Math.max(wall.thickness + 0.25, op.type === 'door' ? 0.5 : 0.35) + extraTouch,
            wAngle
          )
        ) {
          return { type: 'opening' as const, opening: op };
        }
      }

      // 5. Furniture (non-rugs first, then rugs)
      const isRugHit = (k: string) =>
        k === 'rug' || k === 'lemana_rug_scandi' || k === 'lemana_rug_round';
      const orderedFurniture = [...plan.furniture].sort((a, b) =>
        !isRugHit(a.kind) && isRugHit(b.kind) ? -1 : isRugHit(a.kind) && !isRugHit(b.kind) ? 1 : 0
      );
      const furnPad = isTouch ? 8 / scale : 0;
      for (const item of orderedFurniture) {
        if (
          pointInRotatedRect(
            world,
            item.x,
            item.y,
            item.width + furnPad,
            item.depth + furnPad,
            item.rotation
          )
        ) {
          return { type: 'furniture' as const, item };
        }
      }

      // 6. Walls
      const wallTol = (isTouch ? 18 : 10) / scale;
      for (const wall of plan.walls) {
        const proj = projectPointOnSegment(world, wall.start, wall.end);
        if (proj.distance <= Math.max(wall.thickness / 2, wallTol)) {
          return { type: 'wall' as const, wall };
        }
      }

      // 7. Rooms
      for (const room of rooms) {
        if (pointInPolygon(world, room.polygon)) {
          return { type: 'room' as const, room };
        }
      }

      return null;
    },
    [plan.furniture, plan.openings, plan.walls, rooms, selection]
  );

  // Nearest wall helper for placing doors/windows (used on hover & touch)
  const findNearestOpeningPreview = useCallback(
    (world: Point2D, type: 'door' | 'window') => {
      let bestWall: Wall | null = null;
      let bestDist = Infinity;
      let bestT = 0.5;
      for (const w of plan.walls) {
        const proj = projectPointOnSegment(world, w.start, w.end);
        if (proj.distance < bestDist) {
          bestDist = proj.distance;
          bestWall = w;
          bestT = proj.t;
        }
      }
      if (bestWall && bestDist < 0.75) {
        const wallLen = dist(bestWall.start, bestWall.end);
        const wOp = type === 'door' ? 0.9 : 1.4;
        const halfM = Math.min(0.45, (wOp / 2 + 0.05) / Math.max(wallLen, 0.2));
        return {
          wall: bestWall,
          t: clamp(bestT, halfM, 1 - halfM),
          type,
        };
      }
      return null;
    },
    [plan.walls]
  );

  const getRelativeCoords = (clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { sx: clientX - rect.left, sy: clientY - rect.top };
  };

  // Unified Pointer Events (Mouse + Apple Pencil + Multi-Touch iPad)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    setDimEdit(null);
    const { sx, sy } = getRelativeCoords(e.clientX, e.clientY);
    const isTouch = e.pointerType === 'touch';

    activePointersRef.current.set(e.pointerId, {
      sx,
      sy,
      pointerType: e.pointerType,
    });

    try {
      canvasRef.current.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unavailable
    }

    // Two-finger gesture detected -> switch immediately to Pinch-Zoom + Two-Finger Pan
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const startDist = Math.max(10, Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy));
      const midX = (pts[0].sx + pts[1].sx) / 2;
      const midY = (pts[0].sy + pts[1].sy) / 2;
      pinchRef.current = {
        startDist,
        startScale: viewRef.current.scale,
        midWorld: screenToWorld(midX, midY),
      };

      // Cancel accidental single-finger wall/room start if second finger landed quickly
      if (
        dragRef.current?.kind === 'wall_touch_draw' ||
        (tool === 'wall' && Date.now() - wallTouchStartTimeRef.current < 220)
      ) {
        setWallStart(null);
        setCursorWorld(null);
      }
      dragRef.current = null;
      setSnapIndicator(null);
      setOpeningPreview(null);
      triggerDraw();
      return;
    }

    if (activePointersRef.current.size > 2) return;

    const world = screenToWorld(sx, sy);

    // Middle mouse button or Space+Left -> pan
    if (e.button === 1 || (e.button === 0 && spacePressed)) {
      e.preventDefault();
      dragRef.current = {
        kind: 'pan',
        startScreenX: sx,
        startScreenY: sy,
        startPanX: viewRef.current.panX,
        startPanY: viewRef.current.panY,
        moved: false,
      };
      return;
    }

    // Right click
    if (e.button === 2) {
      if (tool === 'wall' && wallStart) {
        setWallStart(null);
        return;
      }
      dragRef.current = {
        kind: 'pan',
        startScreenX: sx,
        startScreenY: sy,
        startPanX: viewRef.current.panX,
        startPanY: viewRef.current.panY,
        moved: false,
      };
      return;
    }

    if (e.button !== 0 && !isTouch) return;

    // Tool: Wall drawing
    if (tool === 'wall') {
      const snapped = computeSnappedPoint(world);
      if (isTouch) {
        wallTouchStartTimeRef.current = Date.now();
        if (!wallStart) {
          setWallStart(snapped.point);
          setCursorWorld(snapped.point);
          dragRef.current = {
            kind: 'wall_touch_draw',
            startPoint: snapped.point,
            startScreenX: sx,
            startScreenY: sy,
            movedEnough: false,
          };
        } else {
          // Second touch: update preview and commit on release (or drag to refine endpoint!)
          setCursorWorld(snapped.point);
          dragRef.current = {
            kind: 'wall_touch_draw',
            startPoint: wallStart,
            startScreenX: sx,
            startScreenY: sy,
            movedEnough: true,
          };
        }
        triggerDraw();
        return;
      }

      // Mouse / Pencil click-to-draw
      if (!wallStart) {
        setWallStart(snapped.point);
        setCursorWorld(snapped.point);
      } else {
        if (dist(wallStart, snapped.point) >= 0.15) {
          onAddWall(wallStart, snapped.point);
          if (snapped.kind === 'vertex') {
            setWallStart(null);
          } else {
            setWallStart(snapped.point);
          }
        }
      }
      return;
    }

    // Tool: Room rectangle
    if (tool === 'room') {
      const snapped = computeSnappedPoint(world);
      dragRef.current = {
        kind: 'room_draw',
        startWorld: snapped.point,
        currWorld: snapped.point,
      };
      triggerDraw();
      return;
    }

    // Tool: Door or Window
    if (tool === 'door' || tool === 'window') {
      const preview = findNearestOpeningPreview(world, tool);
      if (isTouch) {
        setOpeningPreview(preview);
        dragRef.current = { kind: 'opening_place', openingType: tool };
        triggerDraw();
      } else if (preview) {
        onAddOpening(preview.wall.id, preview.type, preview.t);
        onToolResetToSelect();
      }
      return;
    }

    // Tool: Select / Move
    const hit = hitTest(sx, sy, world, isTouch);

    if (!hit) {
      if (isTouch) {
        // 1-finger drag on empty canvas pans; quick tap clears selection
        dragRef.current = {
          kind: 'pan',
          startScreenX: sx,
          startScreenY: sy,
          startPanX: viewRef.current.panX,
          startPanY: viewRef.current.panY,
          pendingClearTap: true,
          moved: false,
        };
      } else {
        onSelect(null);
      }
      return;
    }

    if (hit.type === 'dim_label') {
      onSelect({ type: 'wall', id: hit.box.wallId });
      setDimEdit({
        wallId: hit.box.wallId,
        screenX: hit.box.cx,
        screenY: hit.box.cy,
        value:
          unit === 'cm'
            ? String(Math.round(hit.box.lengthMeters * 100))
            : hit.box.lengthMeters.toFixed(2),
      });
      return;
    }

    if (hit.type === 'furniture_rotate') {
      dragRef.current = {
        kind: 'furniture_rotate',
        id: hit.item.id,
        cx: hit.item.x,
        cy: hit.item.y,
      };
      return;
    }

    if (hit.type === 'furniture_resize') {
      dragRef.current = {
        kind: 'furniture_resize',
        id: hit.item.id,
        cornerIdx: hit.cornerIdx,
        cx: hit.item.x,
        cy: hit.item.y,
        rotation: hit.item.rotation,
        origW: hit.item.width,
        origD: hit.item.depth,
      };
      return;
    }

    if (hit.type === 'wall_endpoint') {
      const origPt = hit.endType === 'start' ? hit.wall.start : hit.wall.end;
      const connected: { wallId: string; endType: 'start' | 'end' }[] = [];
      for (const w of plan.walls) {
        if (w.id === hit.wall.id) continue;
        if (dist(w.start, origPt) < 0.03) connected.push({ wallId: w.id, endType: 'start' });
        if (dist(w.end, origPt) < 0.03) connected.push({ wallId: w.id, endType: 'end' });
      }
      dragRef.current = {
        kind: 'wall_endpoint',
        wallId: hit.wall.id,
        endType: hit.endType,
        origPoint: { ...origPt },
        connected,
      };
      return;
    }

    if (hit.type === 'opening') {
      onSelect({ type: 'opening', id: hit.opening.id });
      dragRef.current = { kind: 'opening', openingId: hit.opening.id };
      return;
    }

    if (hit.type === 'furniture') {
      onSelect({ type: 'furniture', id: hit.item.id });
      dragRef.current = {
        kind: 'furniture_move',
        id: hit.item.id,
        offsetX: hit.item.x - world.x,
        offsetY: hit.item.y - world.y,
      };
      return;
    }

    if (hit.type === 'wall') {
      onSelect({ type: 'wall', id: hit.wall.id });
      dragRef.current = {
        kind: 'wall_body',
        wallId: hit.wall.id,
        startWorld: world,
        origStart: { ...hit.wall.start },
        origEnd: { ...hit.wall.end },
      };
      return;
    }

    if (hit.type === 'room') {
      if (isTouch) {
        // On touch: tapping selects room; dragging pans canvas effortlessly
        dragRef.current = {
          kind: 'pan',
          startScreenX: sx,
          startScreenY: sy,
          startPanX: viewRef.current.panX,
          startPanY: viewRef.current.panY,
          pendingRoomTap: hit.room.id,
          moved: false,
        };
      } else {
        onSelect({ type: 'room', id: hit.room.id });
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const { sx, sy } = getRelativeCoords(e.clientX, e.clientY);

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, {
        sx,
        sy,
        pointerType: e.pointerType,
      });
    }

    // Two-finger Pinch-Zoom & Pan
    if (activePointersRef.current.size === 2 && pinchRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const curDist = Math.max(10, Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy));
      const midX = (pts[0].sx + pts[1].sx) / 2;
      const midY = (pts[0].sy + pts[1].sy) / 2;
      const nextScale = clamp(
        pinchRef.current.startScale * (curDist / pinchRef.current.startDist),
        25,
        280
      );
      const rect = canvasRef.current.getBoundingClientRect();
      viewRef.current.scale = nextScale;
      viewRef.current.panX = midX - rect.width / 2 - pinchRef.current.midWorld.x * nextScale;
      viewRef.current.panY = midY - rect.height / 2 - pinchRef.current.midWorld.y * nextScale;
      onZoomChange(Math.round((nextScale / BASE_PX_PER_METER) * 100));
      triggerDraw();
      return;
    }

    if (activePointersRef.current.size > 1) return;

    const world = screenToWorld(sx, sy);
    const drag = dragRef.current;

    if (drag) {
      if (drag.kind === 'pan') {
        const dx = sx - drag.startScreenX;
        const dy = sy - drag.startScreenY;
        if (Math.hypot(dx, dy) > 6) {
          drag.moved = true;
        }
        viewRef.current.panX = drag.startPanX + dx;
        viewRef.current.panY = drag.startPanY + dy;
        triggerDraw();
        return;
      }

      if (drag.kind === 'wall_touch_draw') {
        const snapped = computeSnappedPoint(world);
        if (Math.hypot(sx - drag.startScreenX, sy - drag.startScreenY) > 16) {
          drag.movedEnough = true;
        }
        setCursorWorld(snapped.point);
        setSnapIndicator(snapped);
        triggerDraw();
        return;
      }

      if (drag.kind === 'opening_place') {
        setOpeningPreview(findNearestOpeningPreview(world, drag.openingType));
        triggerDraw();
        return;
      }

      if (drag.kind === 'room_draw') {
        const snapped = computeSnappedPoint(world);
        drag.currWorld = snapped.point;
        setSnapIndicator(snapped);
        triggerDraw();
        return;
      }

      if (drag.kind === 'wall_endpoint') {
        const snapped = computeSnappedPoint(world, drag.wallId);
        setSnapIndicator(snapped);
        const wall = plan.walls.find((w) => w.id === drag.wallId);
        if (wall) {
          const newStart = drag.endType === 'start' ? snapped.point : wall.start;
          const newEnd = drag.endType === 'end' ? snapped.point : wall.end;
          onUpdateWall(wall.id, newStart, newEnd, false);
          for (const c of drag.connected) {
            const cw = plan.walls.find((x) => x.id === c.wallId);
            if (cw) {
              onUpdateWall(
                cw.id,
                c.endType === 'start' ? snapped.point : cw.start,
                c.endType === 'end' ? snapped.point : cw.end,
                false
              );
            }
          }
        }
        return;
      }

      if (drag.kind === 'wall_body') {
        const dx = world.x - drag.startWorld.x;
        const dy = world.y - drag.startWorld.y;
        const sDx = snapEnabled ? Math.round(dx * 10) / 10 : dx;
        const sDy = snapEnabled ? Math.round(dy * 10) / 10 : dy;
        onUpdateWall(
          drag.wallId,
          { x: drag.origStart.x + sDx, y: drag.origStart.y + sDy },
          { x: drag.origEnd.x + sDx, y: drag.origEnd.y + sDy },
          false
        );
        return;
      }

      if (drag.kind === 'opening') {
        let bestWall: Wall | null = null;
        let bestDist = Infinity;
        let bestT = 0.5;
        for (const w of plan.walls) {
          const proj = projectPointOnSegment(world, w.start, w.end);
          if (proj.distance < bestDist) {
            bestDist = proj.distance;
            bestWall = w;
            bestT = proj.t;
          }
        }
        if (bestWall && bestDist < 1.0) {
          const wallLen = dist(bestWall.start, bestWall.end);
          const op = plan.openings.find((o) => o.id === drag.openingId);
          const halfMargin = op ? Math.min(0.45, (op.width / 2 + 0.05) / Math.max(wallLen, 0.2)) : 0.1;
          const clampedT = clamp(bestT, halfMargin, 1 - halfMargin);
          onMoveOpening(drag.openingId, bestWall.id, clampedT, false);
        }
        return;
      }

      if (drag.kind === 'furniture_move') {
        const rawX = world.x + drag.offsetX;
        const rawY = world.y + drag.offsetY;
        const snapped = snapEnabled ? snapPoint({ x: rawX, y: rawY }, 0.05) : { x: rawX, y: rawY };
        onUpdateFurniture(drag.id, { x: snapped.x, y: snapped.y }, false);
        return;
      }

      if (drag.kind === 'furniture_rotate') {
        const angleRad = Math.atan2(world.y - drag.cy, world.x - drag.cx);
        let deg = (angleRad * 180) / Math.PI + 90;
        if (!e.altKey) {
          deg = Math.round(deg / 15) * 15;
        }
        onUpdateFurniture(drag.id, { rotation: ((deg % 360) + 360) % 360 }, false);
        return;
      }

      if (drag.kind === 'furniture_resize') {
        const rad = (-drag.rotation * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const dx = world.x - drag.cx;
        const dy = world.y - drag.cy;
        const lx = Math.abs(dx * cos - dy * sin) * 2;
        const ly = Math.abs(dx * sin + dy * cos) * 2;
        const nw = clamp(snapEnabled ? Math.round(lx * 20) / 20 : lx, 0.25, 5.0);
        const nd = clamp(snapEnabled ? Math.round(ly * 20) / 20 : ly, 0.25, 5.0);
        onUpdateFurniture(drag.id, { width: Number(nw.toFixed(2)), depth: Number(nd.toFixed(2)) }, false);
        return;
      }
    }

    if (e.pointerType === 'touch') return;

    // Mouse / Pencil hover previews
    if (tool === 'wall') {
      const snapped = computeSnappedPoint(world);
      if (wallStart && e.shiftKey) {
        const dx = Math.abs(snapped.point.x - wallStart.x);
        const dy = Math.abs(snapped.point.y - wallStart.y);
        if (dx > dy) {
          snapped.point = { x: snapped.point.x, y: wallStart.y };
        } else {
          snapped.point = { x: wallStart.x, y: snapped.point.y };
        }
      }
      setCursorWorld(snapped.point);
      setSnapIndicator(snapped);
      return;
    }

    if (tool === 'room') {
      const snapped = computeSnappedPoint(world);
      setSnapIndicator(snapped);
      return;
    }

    if (tool === 'door' || tool === 'window') {
      setOpeningPreview(findNearestOpeningPreview(world, tool));
      return;
    }

    // Hover feedback in select mode
    const hit = hitTest(sx, sy, world, false);
    if (hit?.type === 'dim_label') {
      setHoveredDimWallId(hit.box.wallId);
      setHoveredTarget(null);
    } else {
      setHoveredDimWallId(null);
      if (hit?.type === 'wall') setHoveredTarget({ type: 'wall', id: hit.wall.id });
      else if (hit?.type === 'opening') setHoveredTarget({ type: 'opening', id: hit.opening.id });
      else if (hit?.type === 'furniture') setHoveredTarget({ type: 'furniture', id: hit.item.id });
      else if (hit?.type === 'room') setHoveredTarget({ type: 'room', id: hit.room.id });
      else setHoveredTarget(null);
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    try {
      if (canvasRef.current?.hasPointerCapture(e.pointerId)) {
        canvasRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    if (activePointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    // If one finger remains after a two-finger pinch, don't start an accidental drag
    if (activePointersRef.current.size === 1) {
      dragRef.current = null;
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setSnapIndicator(null);

    if (e.type === 'pointercancel') {
      setOpeningPreview(null);
      return;
    }

    if (drag.kind === 'pan') {
      if (!drag.moved) {
        if (drag.pendingRoomTap) {
          onSelect({ type: 'room', id: drag.pendingRoomTap });
        } else if (drag.pendingClearTap) {
          onSelect(null);
        }
      }
      return;
    }

    if (drag.kind === 'wall_touch_draw') {
      const { sx, sy } = getRelativeCoords(e.clientX, e.clientY);
      const world = screenToWorld(sx, sy);
      const snapped = computeSnappedPoint(world);
      if (drag.movedEnough && dist(drag.startPoint, snapped.point) >= 0.2) {
        onAddWall(drag.startPoint, snapped.point);
        if (snapped.kind === 'vertex') {
          setWallStart(null);
          setCursorWorld(null);
        } else {
          setWallStart(snapped.point);
          setCursorWorld(snapped.point);
        }
      }
      triggerDraw();
      return;
    }

    if (drag.kind === 'opening_place') {
      const { sx, sy } = getRelativeCoords(e.clientX, e.clientY);
      const world = screenToWorld(sx, sy);
      const preview = findNearestOpeningPreview(world, drag.openingType);
      setOpeningPreview(null);
      if (preview) {
        onAddOpening(preview.wall.id, preview.type, preview.t);
        onToolResetToSelect();
      }
      triggerDraw();
      return;
    }

    if (drag.kind === 'room_draw') {
      const rw = Math.abs(drag.currWorld.x - drag.startWorld.x);
      const rd = Math.abs(drag.currWorld.y - drag.startWorld.y);
      if (rw < 0.25 && rd < 0.25) {
        onAddRoom(
          drag.startWorld.x - 2.0,
          drag.startWorld.y - 1.5,
          drag.startWorld.x + 2.0,
          drag.startWorld.y + 1.5
        );
      } else if (rw >= 0.4 && rd >= 0.4) {
        onAddRoom(
          Math.min(drag.startWorld.x, drag.currWorld.x),
          Math.min(drag.startWorld.y, drag.currWorld.y),
          Math.max(drag.startWorld.x, drag.currWorld.x),
          Math.max(drag.startWorld.y, drag.currWorld.y)
        );
      }
      onToolResetToSelect();
      triggerDraw();
      return;
    }

    if (drag.kind === 'wall_endpoint') {
      const wall = plan.walls.find((w) => w.id === drag.wallId);
      if (wall) onUpdateWall(wall.id, wall.start, wall.end, true);
    } else if (drag.kind === 'wall_body') {
      const wall = plan.walls.find((w) => w.id === drag.wallId);
      if (wall) onUpdateWall(wall.id, wall.start, wall.end, true);
    } else if (drag.kind === 'opening') {
      const op = plan.openings.find((o) => o.id === drag.openingId);
      if (op) onMoveOpening(op.id, op.wallId, op.position, true);
    } else if (
      drag.kind === 'furniture_move' ||
      drag.kind === 'furniture_rotate' ||
      drag.kind === 'furniture_resize'
    ) {
      const item = plan.furniture.find((f) => f.id === drag.id);
      if (item) {
        onUpdateFurniture(
          item.id,
          { x: item.x, y: item.y, width: item.width, depth: item.depth, rotation: item.rotation },
          true
        );
      }
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (!canvasRef.current) return;
    const { sx, sy } = getRelativeCoords(e.clientX, e.clientY);
    const before = screenToWorld(sx, sy);

    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    const nextScale = clamp(viewRef.current.scale * factor, 25, 280);
    viewRef.current.scale = nextScale;

    const rect = canvasRef.current.getBoundingClientRect();
    viewRef.current.panX = sx - rect.width / 2 - before.x * nextScale;
    viewRef.current.panY = sy - rect.height / 2 - before.y * nextScale;

    onZoomChange(Math.round((nextScale / BASE_PX_PER_METER) * 100));
    triggerDraw();
  };

  const handleDoubleClick = () => {
    if (tool === 'wall' && wallStart) {
      setWallStart(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/archplan-furniture');
    if (!raw || !canvasRef.current) return;
    try {
      const template = JSON.parse(raw) as FurnitureTemplate;
      const { sx, sy } = getRelativeCoords(e.clientX, e.clientY);
      const world = screenToWorld(sx, sy);
      const snapped = snapEnabled ? snapPoint(world, 0.1) : world;
      onDropFurniture(template, snapped.x, snapped.y);
    } catch {
      // Ignore malformed drop
    }
  };

  const submitDimEdit = () => {
    if (!dimEdit) return;
    const parsed = parseFloat(dimEdit.value.replace(',', '.'));
    if (!isNaN(parsed) && parsed > 0) {
      const meters = unit === 'cm' ? parsed / 100 : parsed;
      if (meters >= 0.2 && meters <= 40) {
        onResizeWallLength(dimEdit.wallId, meters);
      }
    }
    setDimEdit(null);
  };

  const cursorClass = spacePressed
    ? 'cursor-grab active:cursor-grabbing'
    : hoveredDimWallId
      ? 'cursor-text'
      : tool === 'wall' || tool === 'room' || tool === 'door' || tool === 'window'
        ? 'cursor-crosshair'
        : 'cursor-default';

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none touch-none bg-[#FAFBFC]"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <canvas
        ref={canvasRef}
        className={`block w-full h-full touch-none ${cursorClass}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
      />

      {/* Touch-friendly bar to finish wall chain on iPad without Esc/right-click */}
      {tool === 'wall' && wallStart && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-lg border border-blue-200 bg-white/95 px-3 py-1.5 shadow-md">
          <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
            Построение стены
          </span>
          <button
            type="button"
            onClick={() => {
              setWallStart(null);
              setCursorWorld(null);
            }}
            className="px-2.5 py-1 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
          >
            Завершить
          </button>
        </div>
      )}

      {/* Inline dimension editor popover when tapping/clicking on a wall length */}
      {dimEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitDimEdit();
          }}
          style={{
            left: `${dimEdit.screenX}px`,
            top: `${dimEdit.screenY}px`,
            transform: 'translate(-50%, -50%)',
          }}
          className="absolute z-20 flex items-center gap-1 rounded-md border border-[#2563EB] bg-white px-2 py-1.5 shadow-md"
        >
          <input
            ref={dimInputRef}
            type="text"
            inputMode="decimal"
            value={dimEdit.value}
            onChange={(e) => setDimEdit({ ...dimEdit, value: e.target.value })}
            onBlur={submitDimEdit}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                setDimEdit(null);
              }
            }}
            className="w-16 text-center text-sm font-mono-num font-semibold text-slate-900 outline-none"
          />
          <span className="text-xs font-medium text-slate-500 pr-0.5">
            {unit === 'cm' ? 'см' : 'м'}
          </span>
        </form>
      )}

      {/* Subtle 2D viewport zoom buttons (bottom-right of canvas) */}
      <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 p-1 shadow-sm">
        <button
          type="button"
          onClick={() => {
            viewRef.current.scale = clamp(viewRef.current.scale / 1.2, 25, 280);
            onZoomChange(Math.round((viewRef.current.scale / BASE_PX_PER_METER) * 100));
            triggerDraw();
          }}
          title="Уменьшить масштаб"
          className="min-w-[34px] min-h-[34px] px-2 py-1 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded transition-colors"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => {
            viewRef.current = { panX: 0, panY: 0, scale: BASE_PX_PER_METER };
            onZoomChange(100);
            triggerDraw();
          }}
          title="Сбросить вид (100%)"
          className="min-h-[34px] px-2.5 py-1 text-xs font-mono-num font-medium text-slate-700 hover:bg-slate-100 rounded transition-colors"
        >
          1:1
        </button>
        <button
          type="button"
          onClick={() => {
            viewRef.current.scale = clamp(viewRef.current.scale * 1.2, 25, 280);
            onZoomChange(Math.round((viewRef.current.scale / BASE_PX_PER_METER) * 100));
            triggerDraw();
          }}
          title="Увеличить масштаб"
          className="min-w-[34px] min-h-[34px] px-2 py-1 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded transition-colors"
        >
          +
        </button>
      </div>
    </div>
  );
});
