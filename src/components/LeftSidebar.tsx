import React, { useEffect, useRef, useState } from 'react';
import {
  DoorOpen,
  MousePointer2,
  PenTool,
  Plus,
  Square,
  Store,
  AppWindow,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  FURNITURE_CATALOG,
} from '../data/catalog';
import {
  FurnitureCategory,
  FurnitureTemplate,
  ToolType,
} from '../types/planner';
import { formatLength } from '../utils/geometry';

interface LeftSidebarProps {
  tool: ToolType;
  unit: 'm' | 'cm';
  onSelectTool: (tool: ToolType) => void;
  onPlaceFurnitureClick: (template: FurnitureTemplate) => void;
  onDropFurnitureAtPoint: (
    template: FurnitureTemplate,
    clientX: number,
    clientY: number
  ) => void;
  onOpenMaterialsStore: () => void;
}

const TOOLS: { id: ToolType; label: string; icon: React.ReactNode; hint: string }[] = [
  {
    id: 'select',
    label: 'Выбор / перемещение',
    icon: <MousePointer2 className="w-4 h-4" />,
    hint: 'V',
  },
  {
    id: 'wall',
    label: 'Рисование стен',
    icon: <PenTool className="w-4 h-4" />,
    hint: 'W',
  },
  {
    id: 'room',
    label: 'Добавить комнату',
    icon: <Square className="w-4 h-4" />,
    hint: 'B',
  },
  {
    id: 'door',
    label: 'Дверь',
    icon: <DoorOpen className="w-4 h-4" />,
    hint: 'D',
  },
  {
    id: 'window',
    label: 'Окно',
    icon: <AppWindow className="w-4 h-4" />,
    hint: 'N',
  },
];

const CATEGORIES: FurnitureCategory[] = ['living', 'bedroom', 'kitchen', 'bathroom'];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  tool,
  unit,
  onSelectTool,
  onPlaceFurnitureClick,
  onDropFurnitureAtPoint,
  onOpenMaterialsStore,
}) => {
  const [activeCategory, setActiveCategory] = useState<FurnitureCategory>('living');
  const [brandFilter, setBrandFilter] = useState<'all' | 'ikea' | 'hoff' | 'lemana'>('all');
  const [dragGhost, setDragGhost] = useState<{
    template: FurnitureTemplate;
    x: number;
    y: number;
  } | null>(null);

  const asideRef = useRef<HTMLElement | null>(null);
  const suppressClickRef = useRef<boolean>(false);
  const onDropRef = useRef(onDropFurnitureAtPoint);
  onDropRef.current = onDropFurnitureAtPoint;

  const touchDragRef = useRef<{
    template: FurnitureTemplate;
    pointerId: number;
    startX: number;
    startY: number;
    sidebarRight: number;
    active: boolean;
  } | null>(null);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const td = touchDragRef.current;
      if (!td || e.pointerId !== td.pointerId) return;

      const dx = e.clientX - td.startX;
      const dy = e.clientY - td.startY;

      if (!td.active) {
        // Cancel custom drag if the user clearly intends to scroll the catalog vertically
        if (
          Math.abs(dy) > 12 &&
          Math.abs(dy) > Math.abs(dx) * 1.15 &&
          e.clientX <= td.sidebarRight - 8
        ) {
          touchDragRef.current = null;
          return;
        }

        // Activate drag when pulling right toward the canvas or crossing the sidebar edge
        if (
          e.clientX > td.sidebarRight - 10 ||
          (dx > 14 && Math.abs(dx) > Math.abs(dy) * 0.85)
        ) {
          td.active = true;
          suppressClickRef.current = true;
          document.body.style.touchAction = 'none';
          setDragGhost({
            template: td.template,
            x: e.clientX,
            y: e.clientY,
          });
        }
        return;
      }

      if (e.cancelable) e.preventDefault();
      setDragGhost({
        template: td.template,
        x: e.clientX,
        y: e.clientY,
      });
    };

    const finishDrag = (e: PointerEvent, commit: boolean) => {
      const td = touchDragRef.current;
      if (!td || e.pointerId !== td.pointerId) return;
      const wasActive = td.active;
      const tpl = td.template;
      touchDragRef.current = null;
      document.body.style.touchAction = '';
      setDragGhost(null);

      if (wasActive) {
        if (commit) {
          onDropRef.current(tpl, e.clientX, e.clientY);
        }
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 180);
      }
    };

    const onPointerUp = (e: PointerEvent) => finishDrag(e, true);
    const onPointerCancel = (e: PointerEvent) => finishDrag(e, false);

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);

    return () => {
      document.body.style.touchAction = '';
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, []);

  const items = FURNITURE_CATALOG.filter(
    (item) =>
      item.category === activeCategory &&
      (brandFilter === 'all' || item.brand === brandFilter)
  );

  return (
    <aside
      ref={asideRef}
      className="w-[224px] lg:w-[272px] shrink-0 bg-white border-r border-slate-200 flex flex-col h-full overflow-hidden select-none"
    >
      {/* Drawing & Architectural Tools */}
      <div className="p-2.5 lg:p-3 border-b border-slate-200">
        <h2 className="text-xs font-semibold text-slate-500 mb-2 px-1">
          Инструменты плана
        </h2>
        <div className="flex flex-col gap-1">
          {TOOLS.map((t) => {
            const active = tool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTool(t.id)}
                className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
                    : 'text-slate-700 hover:bg-slate-100 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2 lg:gap-2.5 truncate">
                  {t.icon}
                  <span className="truncate">{t.label}</span>
                </span>
                <span className="hidden lg:inline text-[11px] font-mono-num text-slate-400">
                  {t.hint}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenMaterialsStore}
          className="mt-2 w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#15803D]/25 bg-[#15803D]/10 hover:bg-[#15803D]/15 text-[#15803D] text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <Store className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Отделка · Lemana Pro</span>
        </button>
      </div>

      {/* Furniture Library */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="px-2.5 lg:px-3 pt-2.5 lg:pt-3 pb-2 border-b border-slate-100">
          <div className="flex items-center justify-between mb-1.5 px-1">
            <h2 className="text-xs font-semibold text-slate-500">
              Библиотека мебели
            </h2>
            <span className="text-[11px] font-mono-num text-slate-400">
              {items.length}
            </span>
          </div>

          {/* Brand Filter Tabs */}
          <div className="grid grid-cols-4 gap-0.5 rounded-lg bg-slate-100 p-0.5 mb-2">
            <button
              type="button"
              onClick={() => setBrandFilter('all')}
              className={`px-1 py-1 text-[11px] font-semibold rounded-md transition-colors truncate ${
                brandFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Все
            </button>
            <button
              type="button"
              onClick={() => setBrandFilter('ikea')}
              className={`px-1 py-1 text-[11px] font-semibold rounded-md transition-colors truncate ${
                brandFilter === 'ikea'
                  ? 'bg-[#0058A3] text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              ИКЕА
            </button>
            <button
              type="button"
              onClick={() => setBrandFilter('hoff')}
              className={`px-1 py-1 text-[11px] font-semibold rounded-md transition-colors truncate ${
                brandFilter === 'hoff'
                  ? 'bg-[#E11D48] text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Hoff
            </button>
            <button
              type="button"
              onClick={() => setBrandFilter('lemana')}
              className={`px-1 py-1 text-[11px] font-semibold rounded-md transition-colors truncate ${
                brandFilter === 'lemana'
                  ? 'bg-[#15803D] text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Lemana
            </button>
          </div>

          {/* 2x2 Category Tabs */}
          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                  activeCategory === cat
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto touch-pan-y cad-scroll p-2 lg:p-2.5 flex flex-col gap-1.5">
          {items.map((item) => (
            <div
              key={item.kind}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(
                  'application/archplan-furniture',
                  JSON.stringify(item)
                );
                e.dataTransfer.effectAllowed = 'copy';
              }}
              onPointerDown={(e) => {
                if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
                const sidebarRight =
                  asideRef.current?.getBoundingClientRect().right ?? 272;
                touchDragRef.current = {
                  template: item,
                  pointerId: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
                  sidebarRight,
                  active: false,
                };
              }}
              onClick={() => {
                if (suppressClickRef.current) {
                  suppressClickRef.current = false;
                  return;
                }
                onPlaceFurnitureClick(item);
              }}
              title="Перетащите на 2D-план или нажмите, чтобы добавить"
              className="group flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 bg-white hover:border-[#2563EB]/60 hover:bg-[#F8FAFF] active:bg-[#EFF6FF] cursor-grab active:cursor-grabbing transition-colors"
            >
              <div className="flex items-center gap-2 lg:gap-2.5 min-w-0">
                {/* Mini proportional top-down swatch */}
                <div className="w-8 h-8 lg:w-9 lg:h-9 shrink-0 rounded-md bg-slate-50 border border-slate-200/80 flex items-center justify-center p-1">
                  <div
                    style={{
                      backgroundColor: item.color,
                      borderColor: item.accentColor || '#475569',
                      width: `${Math.max(10, Math.min(24, (item.width / Math.max(item.width, item.depth)) * 22))}px`,
                      height: `${Math.max(10, Math.min(24, (item.depth / Math.max(item.width, item.depth)) * 22))}px`,
                    }}
                    className="rounded-[2px] border"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 truncate">
                    {item.name}
                  </div>
                  <div className="text-[11px] font-mono-num text-slate-500">
                    {formatLength(item.width, unit)} × {formatLength(item.depth, unit)}
                  </div>
                </div>
              </div>

              <span className="w-6 h-6 rounded-md flex items-center justify-center text-slate-400 group-hover:text-[#2563EB] group-hover:bg-blue-50 shrink-0">
                <Plus className="w-3.5 h-3.5" />
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Floating Touch Drag Ghost */}
      {dragGhost && (
        <div
          style={{
            left: dragGhost.x,
            top: dragGhost.y,
          }}
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-14 flex items-center gap-2.5 px-3 py-2 rounded-xl border-2 border-[#2563EB] bg-white shadow-xl"
        >
          <div className="w-8 h-8 shrink-0 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-center p-1">
            <div
              style={{
                backgroundColor: dragGhost.template.color,
                borderColor: dragGhost.template.accentColor || '#475569',
                width: `${Math.max(10, Math.min(22, (dragGhost.template.width / Math.max(dragGhost.template.width, dragGhost.template.depth)) * 20))}px`,
                height: `${Math.max(10, Math.min(22, (dragGhost.template.depth / Math.max(dragGhost.template.width, dragGhost.template.depth)) * 20))}px`,
              }}
              className="rounded-[2px] border"
            />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900 whitespace-nowrap">
              {dragGhost.template.name}
            </div>
            <div className="text-[11px] font-mono-num text-[#2563EB] whitespace-nowrap">
              {formatLength(dragGhost.template.width, unit)} × {formatLength(dragGhost.template.depth, unit)}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
