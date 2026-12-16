import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { TopBar } from './components/TopBar';
import { LeftSidebar } from './components/LeftSidebar';
import { PropertiesPanel } from './components/PropertiesPanel';
import { StatusBar } from './components/StatusBar';
import { Canvas2D, Canvas2DHandle } from './components/Canvas2D';
import { Viewport3D, Viewport3DHandle } from './components/Viewport3D';
import { UserGuideModal } from './components/UserGuideModal';
import { MaterialsStoreModal } from './components/MaterialsStoreModal';
import { EstimateModal } from './components/EstimateModal';
import {
  PLAN_PRESETS,
  PlanPresetMeta,
  createDemoPlan,
  createEmptyPlan,
} from './data/demoPlan';
import {
  Camera3DMode,
  DetectedRoom,
  EstimateSettings,
  FloorMaterialType,
  FloorPlan,
  FurnitureItem,
  FurnitureTemplate,
  MaterialSurface,
  Opening,
  Point2D,
  RoomMeta,
  SelectionTarget,
  ToolType,
  ViewMode,
  Wall,
  WallMaterialType,
} from './types/planner';
import { FinishOption } from './utils/estimate';
import { clamp, detectRooms, dist, findWallsForRoom, uid } from './utils/geometry';
import { normalizeFloorPlan } from './utils/planNormalize';

const STORAGE_KEY =
  typeof window !== 'undefined' && window.location.protocol === 'file:'
    ? `archplan_floorplan_file_${encodeURIComponent(window.location.pathname.split('/').pop() || 'offline')}`
    : 'archplan_floorplan_v3';
const MAX_HISTORY = 40;

function loadEmbeddedPlan(): FloorPlan | null {
  try {
    const el = document.getElementById('archplan-embedded-plan');
    if (!el || !el.textContent) return null;
    const raw = el.textContent.trim();
    if (!raw || raw === 'null') return null;
    const parsed = JSON.parse(raw);
    return normalizeFloorPlan(parsed, 'Встроенный план');
  } catch {
    // Ignore malformed embedded JSON
  }
  return null;
}

function loadInitialPlan(): FloorPlan {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const normalized = normalizeFloorPlan(parsed, 'Мой план');
      if (normalized) return normalized;
    }
  } catch {
    // Fallback to embedded or demo plan
  }
  return loadEmbeddedPlan() || createDemoPlan();
}

export default function App() {
  const [plan, setPlan] = useState<FloorPlan>(() => loadInitialPlan());
  const [history, setHistory] = useState<FloorPlan[]>([]);

  const [viewMode, setViewMode] = useState<ViewMode>('2d');
  const [camera3DMode, setCamera3DMode] = useState<Camera3DMode>('orbit');
  const [tool, setTool] = useState<ToolType>('select');
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [unit, setUnit] = useState<'m' | 'cm'>('m');
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [selection, setSelection] = useState<SelectionTarget>(null);
  const [showNewPlanModal, setShowNewPlanModal] = useState<boolean>(false);
  const [showEstimateModal, setShowEstimateModal] = useState<boolean>(false);
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);
  const [showMaterialsStore, setShowMaterialsStore] = useState<boolean>(false);
  const [materialsStoreSurface, setMaterialsStoreSurface] = useState<MaterialSurface>('wall');
  const [isExportingOffline, setIsExportingOffline] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const canvas2DRef = useRef<Canvas2DHandle | null>(null);
  const viewport3DRef = useRef<Viewport3DHandle | null>(null);
  const viewportContainerRef = useRef<HTMLDivElement | null>(null);
  const dragHistorySavedRef = useRef<boolean>(false);
  const planRef = useRef(plan);
  planRef.current = plan;

  // Autosave to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
    } catch {
      // Ignore storage quota errors
    }
  }, [plan]);

  // Detected closed rooms & total area
  const rooms = useMemo(
    () => detectRooms(plan.walls, plan.roomsMeta),
    [plan.walls, plan.roomsMeta]
  );

  const totalArea = useMemo(
    () => rooms.reduce((sum, r) => sum + r.area, 0),
    [rooms]
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  const pushHistory = useCallback((snapshot?: FloorPlan) => {
    const snap = snapshot || planRef.current;
    setHistory((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap]);
  }, []);

  const commitPlanChange = useCallback(
    (updater: (prev: FloorPlan) => FloorPlan) => {
      pushHistory(planRef.current);
      setPlan((prev) => updater(prev));
    },
    [pushHistory]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setPlan(last);
      setSelection(null);
      return prev.slice(0, -1);
    });
  }, []);

  // Delete selected item
  const deleteSelected = useCallback(() => {
    if (!selection) return;
    if (selection.type === 'wall') {
      commitPlanChange((prev) => ({
        ...prev,
        walls: prev.walls.filter((w) => w.id !== selection.id),
        openings: prev.openings.filter((o) => o.wallId !== selection.id),
      }));
      setSelection(null);
    } else if (selection.type === 'opening') {
      commitPlanChange((prev) => ({
        ...prev,
        openings: prev.openings.filter((o) => o.id !== selection.id),
      }));
      setSelection(null);
    } else if (selection.type === 'furniture') {
      commitPlanChange((prev) => ({
        ...prev,
        furniture: prev.furniture.filter((f) => f.id !== selection.id),
      }));
      setSelection(null);
    }
  }, [commitPlanChange, selection]);

  // Global keyboard shortcuts (Ctrl+Z, Delete, R to rotate furniture, tool hotkeys)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selection && selection.type !== 'room') {
          e.preventDefault();
          deleteSelected();
        }
        return;
      }

      if (e.code === 'KeyR' && selection?.type === 'furniture') {
        e.preventDefault();
        const step = e.shiftKey ? -90 : 15;
        commitPlanChange((prev) => ({
          ...prev,
          furniture: prev.furniture.map((f) =>
            f.id === selection.id
              ? { ...f, rotation: (((f.rotation + step) % 360) + 360) % 360 }
              : f
          ),
        }));
        return;
      }

      if (viewMode === '2d' && !e.ctrlKey && !e.metaKey) {
        if (e.code === 'KeyV') setTool('select');
        else if (e.code === 'KeyW') setTool('wall');
        else if (e.code === 'KeyB') setTool('room');
        else if (e.code === 'KeyD') setTool('door');
        else if (e.code === 'KeyN') setTool('window');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commitPlanChange, deleteSelected, handleUndo, selection, viewMode]);

  // Wall actions
  const handleAddWall = useCallback(
    (start: Point2D, end: Point2D) => {
      if (dist(start, end) < 0.15) return;
      const newWall: Wall = {
        id: uid('w'),
        start: { ...start },
        end: { ...end },
        thickness: planRef.current.defaultWallThickness,
        height: planRef.current.defaultWallHeight,
        color: '#F5F3EE',
      };
      commitPlanChange((prev) => ({
        ...prev,
        walls: [...prev.walls, newWall],
      }));
    },
    [commitPlanChange]
  );

  const handleAddRoom = useCallback(
    (x1: number, y1: number, x2: number, y2: number) => {
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const minY = Math.min(y1, y2);
      const maxY = Math.max(y1, y2);
      if (maxX - minX < 0.4 || maxY - minY < 0.4) return;

      const t = planRef.current.defaultWallThickness;
      const h = planRef.current.defaultWallHeight;
      const wallsToAdd: Wall[] = [
        { id: uid('w'), start: { x: minX, y: minY }, end: { x: maxX, y: minY }, thickness: t, height: h, color: '#F5F3EE' },
        { id: uid('w'), start: { x: maxX, y: minY }, end: { x: maxX, y: maxY }, thickness: t, height: h, color: '#F5F3EE' },
        { id: uid('w'), start: { x: maxX, y: maxY }, end: { x: minX, y: maxY }, thickness: t, height: h, color: '#F5F3EE' },
        { id: uid('w'), start: { x: minX, y: maxY }, end: { x: minX, y: minY }, thickness: t, height: h, color: '#F5F3EE' },
      ];
      commitPlanChange((prev) => ({
        ...prev,
        walls: [...prev.walls, ...wallsToAdd],
      }));
    },
    [commitPlanChange]
  );

  const handleUpdateWall = useCallback(
    (wallId: string, start: Point2D, end: Point2D, commit = false) => {
      if (!dragHistorySavedRef.current && !commit) {
        pushHistory(planRef.current);
        dragHistorySavedRef.current = true;
      }
      if (commit) {
        dragHistorySavedRef.current = false;
      }
      setPlan((prev) => ({
        ...prev,
        walls: prev.walls.map((w) =>
          w.id === wallId ? { ...w, start: { ...start }, end: { ...end } } : w
        ),
      }));
    },
    [pushHistory]
  );

  const handleResizeWallLength = useCallback(
    (wallId: string, newLengthMeters: number) => {
      const targetWall = planRef.current.walls.find((w) => w.id === wallId);
      if (!targetWall) return;
      const curLen = dist(targetWall.start, targetWall.end);
      if (curLen < 1e-4) return;
      const ux = (targetWall.end.x - targetWall.start.x) / curLen;
      const uy = (targetWall.end.y - targetWall.start.y) / curLen;
      const oldEnd = { ...targetWall.end };
      const newEnd = {
        x: Number((targetWall.start.x + ux * newLengthMeters).toFixed(3)),
        y: Number((targetWall.start.y + uy * newLengthMeters).toFixed(3)),
      };

      commitPlanChange((prev) => ({
        ...prev,
        walls: prev.walls.map((w) => {
          if (w.id === wallId) return { ...w, end: newEnd };
          // Keep connected vertices attached at oldEnd
          let nextStart = w.start;
          let nextEnd = w.end;
          if (dist(w.start, oldEnd) < 0.03) nextStart = { ...newEnd };
          if (dist(w.end, oldEnd) < 0.03) nextEnd = { ...newEnd };
          return { ...w, start: nextStart, end: nextEnd };
        }),
      }));
    },
    [commitPlanChange]
  );

  const handleUpdateWallProps = useCallback(
    (
      wallId: string,
      patch: Partial<Pick<Wall, 'thickness' | 'height' | 'color' | 'material' | 'materialId'>>
    ) => {
      commitPlanChange((prev) => ({
        ...prev,
        walls: prev.walls.map((w) => (w.id === wallId ? { ...w, ...patch } : w)),
      }));
    },
    [commitPlanChange]
  );

  const handleApplyWallFinishToAll = useCallback(
    (material: WallMaterialType, color: string, materialId?: string) => {
      commitPlanChange((prev) => ({
        ...prev,
        walls: prev.walls.map((w) => ({ ...w, material, color, materialId })),
      }));
      showToast('Отделка применена ко всем стенам');
    },
    [commitPlanChange, showToast]
  );

  // Openings (Doors / Windows)
  const handleAddOpening = useCallback(
    (wallId: string, type: 'door' | 'window', position: number) => {
      const wall = planRef.current.walls.find((w) => w.id === wallId);
      if (!wall) return;
      const wallLen = dist(wall.start, wall.end);
      const width = clamp(type === 'door' ? 0.9 : 1.4, 0.4, Math.max(0.4, wallLen - 0.15));
      const newOp: Opening = {
        id: uid('op'),
        wallId,
        type,
        position,
        width,
        height: type === 'door' ? 2.1 : 1.4,
        sillHeight: type === 'door' ? 0 : 0.85,
        hinge: 'left',
        swing: 1,
        color: type === 'door' ? '#D8CFC2' : '#FFFFFF',
      };
      commitPlanChange((prev) => ({
        ...prev,
        openings: [...prev.openings, newOp],
      }));
      setSelection({ type: 'opening', id: newOp.id });
    },
    [commitPlanChange]
  );

  const handleMoveOpening = useCallback(
    (openingId: string, wallId: string, position: number, commit = false) => {
      if (!dragHistorySavedRef.current && !commit) {
        pushHistory(planRef.current);
        dragHistorySavedRef.current = true;
      }
      if (commit) {
        dragHistorySavedRef.current = false;
      }
      setPlan((prev) => ({
        ...prev,
        openings: prev.openings.map((o) =>
          o.id === openingId ? { ...o, wallId, position } : o
        ),
      }));
    },
    [pushHistory]
  );

  const handleUpdateOpening = useCallback(
    (id: string, patch: Partial<Opening>) => {
      commitPlanChange((prev) => ({
        ...prev,
        openings: prev.openings.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      }));
    },
    [commitPlanChange]
  );

  // Furniture actions
  const placeFurnitureAt = useCallback(
    (template: FurnitureTemplate, x: number, y: number) => {
      const item: FurnitureItem = {
        id: uid('f'),
        kind: template.kind,
        name: template.name,
        category: template.category,
        x,
        y,
        width: template.width,
        depth: template.depth,
        height: template.height,
        rotation: 0,
        color: template.color,
        accentColor: template.accentColor,
      };
      commitPlanChange((prev) => ({
        ...prev,
        furniture: [...prev.furniture, item],
      }));
      setSelection({ type: 'furniture', id: item.id });
      setTool('select');
      if (viewMode === '3d') {
        showToast(`Добавлено: ${template.name}`);
      }
    },
    [commitPlanChange, showToast, viewMode]
  );

  const handlePlaceFurnitureClick = useCallback(
    (template: FurnitureTemplate) => {
      const targetCenter =
        rooms[0]?.centroid || { x: 0, y: 0 };
      placeFurnitureAt(
        template,
        Number(targetCenter.x.toFixed(2)),
        Number(targetCenter.y.toFixed(2))
      );
    },
    [placeFurnitureAt, rooms]
  );

  const handleDropFurnitureAtPoint = useCallback(
    (template: FurnitureTemplate, clientX: number, clientY: number) => {
      if (viewMode === '2d') {
        canvas2DRef.current?.dropAtClientPoint(template, clientX, clientY);
        return;
      }
      const rect = viewportContainerRef.current?.getBoundingClientRect();
      if (
        rect &&
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        const targetCenter = rooms[0]?.centroid || { x: 0, y: 0 };
        placeFurnitureAt(
          template,
          Number(targetCenter.x.toFixed(2)),
          Number(targetCenter.y.toFixed(2))
        );
      }
    },
    [placeFurnitureAt, rooms, viewMode]
  );

  const handleUpdateFurniture = useCallback(
    (id: string, patch: Partial<FurnitureItem>, commit = false) => {
      if (!dragHistorySavedRef.current && !commit) {
        pushHistory(planRef.current);
        dragHistorySavedRef.current = true;
      }
      if (commit) {
        dragHistorySavedRef.current = false;
      }
      setPlan((prev) => ({
        ...prev,
        furniture: prev.furniture.map((f) => (f.id === id ? { ...f, ...patch } : f)),
      }));
    },
    [pushHistory]
  );

  const handleDuplicateFurniture = useCallback(
    (id: string) => {
      const src = planRef.current.furniture.find((f) => f.id === id);
      if (!src) return;
      const copy: FurnitureItem = {
        ...src,
        id: uid('f'),
        x: Number((src.x + 0.35).toFixed(2)),
        y: Number((src.y + 0.35).toFixed(2)),
      };
      commitPlanChange((prev) => ({
        ...prev,
        furniture: [...prev.furniture, copy],
      }));
      setSelection({ type: 'furniture', id: copy.id });
    },
    [commitPlanChange]
  );

  // Room metadata update
  const handleUpdateRoomMeta = useCallback(
    (
      room: DetectedRoom,
      patch: Partial<
        Pick<
          RoomMeta,
          | 'name'
          | 'floorMaterial'
          | 'floorColor'
          | 'floorMaterialId'
          | 'wallMaterial'
          | 'wallColor'
          | 'wallMaterialId'
        >
      >
    ) => {
      commitPlanChange((prev) => {
        const exists = prev.roomsMeta.some((m) => m.id === room.id);
        const updatedMeta: RoomMeta = {
          id: room.id,
          name: patch.name ?? room.name,
          floorMaterial: patch.floorMaterial ?? room.floorMaterial,
          floorColor: patch.floorColor ?? room.floorColor,
          floorMaterialId:
            'floorMaterialId' in patch ? patch.floorMaterialId : room.floorMaterialId,
          wallMaterial:
            'wallMaterial' in patch ? patch.wallMaterial : room.wallMaterial,
          wallColor: 'wallColor' in patch ? patch.wallColor : room.wallColor,
          wallMaterialId:
            'wallMaterialId' in patch ? patch.wallMaterialId : room.wallMaterialId,
          centroid: room.centroid,
        };
        return {
          ...prev,
          roomsMeta: exists
            ? prev.roomsMeta.map((m) => (m.id === room.id ? updatedMeta : m))
            : [...prev.roomsMeta, updatedMeta],
        };
      });
    },
    [commitPlanChange]
  );

  const handleOpenMaterialsStore = useCallback(
    (preferredSurface?: MaterialSurface) => {
      if (preferredSurface) {
        setMaterialsStoreSurface(preferredSurface);
      } else if (selection?.type === 'room') {
        setMaterialsStoreSurface('floor');
      } else {
        setMaterialsStoreSurface('wall');
      }
      setShowMaterialsStore(true);
    },
    [selection]
  );

  const handleApplyStoreWallMaterial = useCallback(
    (
      target: 'selected_wall' | 'all_walls' | { roomId: string },
      material: WallMaterialType,
      color: string,
      materialId: string,
      label: string
    ) => {
      if (target === 'selected_wall' && selection?.type === 'wall') {
        commitPlanChange((prev) => ({
          ...prev,
          walls: prev.walls.map((w) =>
            w.id === selection.id ? { ...w, material, color, materialId } : w
          ),
        }));
      } else if (typeof target === 'object' && target.roomId) {
        const room = rooms.find((r) => r.id === target.roomId);
        if (room) {
          const roomWallIds = new Set(
            findWallsForRoom(room, planRef.current.walls).map((w) => w.id)
          );
          commitPlanChange((prev) => {
            const exists = prev.roomsMeta.some((m) => m.id === room.id);
            const updatedMeta: RoomMeta = {
              id: room.id,
              name: room.name,
              floorMaterial: room.floorMaterial,
              floorColor: room.floorColor,
              floorMaterialId: room.floorMaterialId,
              wallMaterial: material,
              wallColor: color,
              wallMaterialId: materialId,
              centroid: room.centroid,
            };
            return {
              ...prev,
              walls: prev.walls.map((w) =>
                roomWallIds.has(w.id) ? { ...w, material, color, materialId } : w
              ),
              roomsMeta: exists
                ? prev.roomsMeta.map((m) => (m.id === room.id ? updatedMeta : m))
                : [...prev.roomsMeta, updatedMeta],
            };
          });
        }
      } else {
        commitPlanChange((prev) => ({
          ...prev,
          walls: prev.walls.map((w) => ({ ...w, material, color, materialId })),
        }));
      }
      showToast(`Применено: ${label}`);
    },
    [commitPlanChange, rooms, selection, showToast]
  );

  const handleApplyStoreFloorMaterial = useCallback(
    (
      target: 'all_rooms' | { roomId: string },
      floorMaterial: FloorMaterialType,
      floorColor: string,
      materialId: string,
      label: string
    ) => {
      commitPlanChange((prev) => {
        const targetRooms =
          target === 'all_rooms'
            ? rooms
            : rooms.filter((r) => r.id === target.roomId);
        let nextMeta = [...prev.roomsMeta];
        for (const r of targetRooms) {
          const exists = nextMeta.some((m) => m.id === r.id);
          const updated: RoomMeta = {
            id: r.id,
            name: r.name,
            floorMaterial,
            floorColor,
            floorMaterialId: materialId,
            wallMaterial: r.wallMaterial,
            wallColor: r.wallColor,
            wallMaterialId: r.wallMaterialId,
            centroid: r.centroid,
          };
          nextMeta = exists
            ? nextMeta.map((m) => (m.id === r.id ? updated : m))
            : [...nextMeta, updated];
        }
        return { ...prev, roomsMeta: nextMeta };
      });
      showToast(`Применено: ${label}`);
    },
    [commitPlanChange, rooms, showToast]
  );

  const handleApplyRoomFloorOption = useCallback(
    (roomId: string, option: FinishOption) => {
      const room = rooms.find((r) => r.id === roomId);
      if (!room) return;
      commitPlanChange((prev) => {
        const exists = prev.roomsMeta.some((m) => m.id === room.id);
        const updatedMeta: RoomMeta = {
          id: room.id,
          name: room.name,
          floorMaterial: option.textureType as FloorMaterialType,
          floorColor: option.color,
          floorMaterialId: option.materialId,
          wallMaterial: room.wallMaterial,
          wallColor: room.wallColor,
          wallMaterialId: room.wallMaterialId,
          centroid: room.centroid,
        };
        return {
          ...prev,
          roomsMeta: exists
            ? prev.roomsMeta.map((m) => (m.id === room.id ? updatedMeta : m))
            : [...prev.roomsMeta, updatedMeta],
        };
      });
    },
    [commitPlanChange, rooms]
  );

  const handleApplyRoomWallOption = useCallback(
    (roomId: string, option: FinishOption) => {
      const room = rooms.find((r) => r.id === roomId);
      if (!room) return;
      const wallMat = option.textureType as WallMaterialType;
      const roomWallIds = new Set(
        findWallsForRoom(room, planRef.current.walls).map((w) => w.id)
      );
      commitPlanChange((prev) => {
        const exists = prev.roomsMeta.some((m) => m.id === room.id);
        const updatedMeta: RoomMeta = {
          id: room.id,
          name: room.name,
          floorMaterial: room.floorMaterial,
          floorColor: room.floorColor,
          floorMaterialId: room.floorMaterialId,
          wallMaterial: wallMat,
          wallColor: option.color,
          wallMaterialId: option.materialId,
          centroid: room.centroid,
        };
        return {
          ...prev,
          walls: prev.walls.map((w) =>
            roomWallIds.has(w.id)
              ? {
                  ...w,
                  material: wallMat,
                  color: option.color,
                  materialId: option.materialId,
                }
              : w
          ),
          roomsMeta: exists
            ? prev.roomsMeta.map((m) => (m.id === room.id ? updatedMeta : m))
            : [...prev.roomsMeta, updatedMeta],
        };
      });
    },
    [commitPlanChange, rooms]
  );

  const handleUpdateEstimateSettings = useCallback((next: EstimateSettings) => {
    setPlan((prev) => ({
      ...prev,
      estimateSettings: next,
    }));
  }, []);

  const handleLoadPreset = useCallback(
    (presetId: PlanPresetMeta['id']) => {
      const preset = PLAN_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      commitPlanChange(() => preset.create());
      setSelection(null);
      showToast(`Загружен шаблон: ${preset.title}`);
    },
    [commitPlanChange, showToast]
  );

  // JSON Save / Load
  const handleSaveJson = () => {
    const blob = new Blob([JSON.stringify(plan, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${plan.projectName.replace(/\s+/g, '_') || 'plan'}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('План сохранён в JSON');
  };

  const handleLoadJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const normalized = normalizeFloorPlan(parsed, 'Загруженный план');
        if (!normalized) {
          showToast('Неверный формат файла JSON');
          return;
        }
        commitPlanChange(() => normalized);
        setSelection(null);
        showToast('План успешно загружен');
      } catch {
        showToast('Ошибка чтения JSON-файла');
      }
    };
    reader.readAsText(file);
  };

  const handleExportPng = () => {
    if (viewMode === '2d') {
      canvas2DRef.current?.exportPng();
    } else {
      viewport3DRef.current?.exportPng();
    }
    showToast('Изображение PNG сохранено');
  };

  const handleExportOfflineHtml = async () => {
    if (isExportingOffline) return;
    setIsExportingOffline(true);
    try {
      const safeEmbeddedJson = JSON.stringify(planRef.current).replace(/</g, '\\u003c');
      let html = '';

      const inlineStyleEl = document.querySelector('style[data-archplan-styles]');
      const inlineBundleEl = document.querySelector('script[data-archplan-bundle]');

      if (inlineStyleEl && inlineBundleEl) {
        // Already running inside standalone offline HTML — re-export directly with zero network calls
        const safeCss = (inlineStyleEl.textContent || '').replace(/<\/(style)/gi, '<\\/$1');
        const safeJs = (inlineBundleEl.textContent || '').replace(/<\/(script)/gi, '<\\/$1');
        html = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <title>АрхиПлан — 2D и 3D планировщик комнат</title>
    <style data-archplan-styles>${safeCss}</style>
  </head>
  <body class="bg-[#F6F7F9] text-[#111827] antialiased selection:bg-[#2563EB]/15 selection:text-[#1D4ED8]">
    <div id="root"></div>
    <script id="archplan-embedded-plan" type="application/json">${safeEmbeddedJson}</script>
    <script data-archplan-bundle>${safeJs}</script>
  </body>
</html>
`;
      } else {
        const res = await fetch(`${import.meta.env.BASE_URL}archplan-offline.html`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const templateHtml = await res.text();
        html = templateHtml.replace(
          /<script id="archplan-embedded-plan" type="application\/json">[\s\S]*?<\/script>/,
          () =>
            `<script id="archplan-embedded-plan" type="application/json">${safeEmbeddedJson}</script>`
        );
      }

      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = (planRef.current.projectName || 'АрхиПлан')
        .trim()
        .replace(/[^\p{L}\p{N}_-]+/gu, '_');
      a.download = `${safeName || 'АрхиПлан'}_офлайн.html`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('Автономный HTML-файл сохранён');
    } catch {
      showToast('Не удалось сформировать офлайн-HTML');
    } finally {
      setIsExportingOffline(false);
    }
  };

  const handleSelectTool = (nextTool: ToolType) => {
    setTool(nextTool);
    if (viewMode === '3d' && nextTool !== 'select') {
      setViewMode('2d');
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#F6F7F9] text-[#111827] overflow-hidden">
      <TopBar
        projectName={plan.projectName}
        onProjectNameChange={(name) =>
          setPlan((prev) => ({ ...prev, projectName: name }))
        }
        viewMode={viewMode}
        onViewModeChange={(m) => {
          setViewMode(m);
          if (m === '3d') setTool('select');
        }}
        canUndo={history.length > 0}
        onUndo={handleUndo}
        onNewPlanClick={() => setShowNewPlanModal(true)}
        onLoadPreset={handleLoadPreset}
        onOpenEstimate={() => setShowEstimateModal(true)}
        onSaveJson={handleSaveJson}
        onLoadJson={handleLoadJson}
        onExportPng={handleExportPng}
        onExportOfflineHtml={handleExportOfflineHtml}
        isExportingOffline={isExportingOffline}
        onOpenMaterialsStore={() => handleOpenMaterialsStore()}
        onOpenGuide={() => setShowGuideModal(true)}
      />

      <main className="no-print flex-1 flex min-h-0 overflow-hidden">
        <LeftSidebar
          tool={tool}
          unit={unit}
          onSelectTool={handleSelectTool}
          onPlaceFurnitureClick={handlePlaceFurnitureClick}
          onDropFurnitureAtPoint={handleDropFurnitureAtPoint}
          onOpenMaterialsStore={() => handleOpenMaterialsStore()}
        />

        <div
          ref={viewportContainerRef}
          className="relative flex-1 min-w-0 h-full overflow-hidden"
        >
          {viewMode === '2d' ? (
            <Canvas2D
              ref={canvas2DRef}
              plan={plan}
              rooms={rooms}
              tool={tool}
              snapEnabled={snapEnabled}
              unit={unit}
              selection={selection}
              onSelect={setSelection}
              onAddWall={handleAddWall}
              onAddRoom={handleAddRoom}
              onAddOpening={handleAddOpening}
              onUpdateWall={handleUpdateWall}
              onResizeWallLength={handleResizeWallLength}
              onMoveOpening={handleMoveOpening}
              onUpdateFurniture={handleUpdateFurniture}
              onDropFurniture={placeFurnitureAt}
              onToolResetToSelect={() => setTool('select')}
              onZoomChange={setZoomPercent}
            />
          ) : (
            <Viewport3D
              ref={viewport3DRef}
              plan={plan}
              rooms={rooms}
              cameraMode={camera3DMode}
              selection={selection}
              onSelect={setSelection}
              onCameraModeChange={setCamera3DMode}
            />
          )}

          {toastMsg && (
            <div className="pointer-events-none absolute top-3 right-3 z-30 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-md">
              {toastMsg}
            </div>
          )}
        </div>

        <PropertiesPanel
          plan={plan}
          rooms={rooms}
          selection={selection}
          unit={unit}
          onUnitChange={setUnit}
          onSelect={setSelection}
          onUpdateDefaults={(patch) =>
            commitPlanChange((prev) => ({ ...prev, ...patch }))
          }
          onResizeWallLength={handleResizeWallLength}
          onUpdateWallProps={handleUpdateWallProps}
          onApplyWallFinishToAll={handleApplyWallFinishToAll}
          onDeleteWall={(id) => {
            commitPlanChange((prev) => ({
              ...prev,
              walls: prev.walls.filter((w) => w.id !== id),
              openings: prev.openings.filter((o) => o.wallId !== id),
            }));
            setSelection(null);
          }}
          onUpdateOpening={handleUpdateOpening}
          onDeleteOpening={(id) => {
            commitPlanChange((prev) => ({
              ...prev,
              openings: prev.openings.filter((o) => o.id !== id),
            }));
            setSelection(null);
          }}
          onUpdateFurniture={handleUpdateFurniture}
          onDuplicateFurniture={handleDuplicateFurniture}
          onDeleteFurniture={(id) => {
            commitPlanChange((prev) => ({
              ...prev,
              furniture: prev.furniture.filter((f) => f.id !== id),
            }));
            setSelection(null);
          }}
          onUpdateRoomMeta={handleUpdateRoomMeta}
          onApplyRoomWallOption={handleApplyRoomWallOption}
          onOpenMaterialsStore={handleOpenMaterialsStore}
        />
      </main>

      <StatusBar
        totalArea={totalArea}
        roomCount={rooms.length}
        zoomPercent={zoomPercent}
        snapEnabled={snapEnabled}
        onToggleSnap={() => setSnapEnabled((s) => !s)}
        viewMode={viewMode}
        tool={tool}
        camera3DMode={camera3DMode}
      />

      {/* New Plan Modal */}
      {showNewPlanModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
          onClick={() => setShowNewPlanModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900 mb-1.5">
              Создать новый план
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed mb-4">
              Начните с чистого листа или выберите один из готовых меблированных демо-шаблонов. Действие можно отменить (<kbd className="font-mono-num">Ctrl+Z</kbd>).
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  commitPlanChange(() => createEmptyPlan());
                  setSelection(null);
                  setShowNewPlanModal(false);
                  showToast('Создан чистый план');
                }}
                className="w-full px-3.5 py-2.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors text-left flex items-center justify-between"
              >
                <span>Начать с чистого листа</span>
                <span className="text-[11px] font-normal text-blue-100">Пустой холст</span>
              </button>

              <div className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Готовые шаблоны квартир
              </div>

              {PLAN_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    handleLoadPreset(preset.id);
                    setShowNewPlanModal(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-left rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {preset.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {preset.subtitle}
                    </div>
                  </div>
                  <span className="font-mono-num text-[11px] font-bold text-[#2563EB] shrink-0">
                    {preset.areaLabel}
                  </span>
                </button>
              ))}

              <button
                type="button"
                onClick={() => setShowNewPlanModal(false)}
                className="w-full px-3.5 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 rounded-lg transition-colors mt-1"
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}

      <EstimateModal
        isOpen={showEstimateModal}
        plan={plan}
        rooms={rooms}
        onClose={() => setShowEstimateModal(false)}
        onUpdateEstimateSettings={handleUpdateEstimateSettings}
        onApplyRoomFloorOption={handleApplyRoomFloorOption}
        onApplyRoomWallOption={handleApplyRoomWallOption}
        onNotify={showToast}
      />

      <UserGuideModal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
      />

      <MaterialsStoreModal
        isOpen={showMaterialsStore}
        initialSurface={materialsStoreSurface}
        selection={selection}
        rooms={rooms}
        walls={plan.walls}
        onClose={() => setShowMaterialsStore(false)}
        onApplyWallMaterial={handleApplyStoreWallMaterial}
        onApplyFloorMaterial={handleApplyStoreFloorMaterial}
      />
    </div>
  );
}
