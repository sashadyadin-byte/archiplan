import React, { useEffect, useMemo, useState } from 'react';
import { Check, Layers, PaintRoller, Store, X } from 'lucide-react';
import { FINISHING_MATERIALS_CATALOG } from '../data/materialsCatalog';
import {
  DetectedRoom,
  FinishingMaterial,
  FloorMaterialType,
  MaterialSurface,
  SelectionTarget,
  Wall,
  WallMaterialType,
} from '../types/planner';
import { getMaterialPreviewDataUrl } from '../utils/textures3d';

interface MaterialsStoreModalProps {
  isOpen: boolean;
  initialSurface?: MaterialSurface;
  selection: SelectionTarget;
  rooms: DetectedRoom[];
  walls: Wall[];
  onClose: () => void;
  onApplyWallMaterial: (
    target: 'selected_wall' | 'all_walls' | { roomId: string },
    material: WallMaterialType,
    color: string,
    materialId: string,
    label: string
  ) => void;
  onApplyFloorMaterial: (
    target: 'all_rooms' | { roomId: string },
    floorMaterial: FloorMaterialType,
    floorColor: string,
    materialId: string,
    label: string
  ) => void;
}

export const MaterialsStoreModal: React.FC<MaterialsStoreModalProps> = ({
  isOpen,
  initialSurface = 'wall',
  selection,
  rooms,
  walls,
  onClose,
  onApplyWallMaterial,
  onApplyFloorMaterial,
}) => {
  const [surface, setSurface] = useState<MaterialSurface>(initialSurface);
  const [categoryFilter, setCategoryFilter] = useState<string>('Все');
  const [wallTargetMode, setWallTargetMode] = useState<
    'selected_wall' | 'room_walls' | 'all_walls'
  >('all_walls');
  const [floorTargetMode, setFloorTargetMode] = useState<'room' | 'all_rooms'>(
    'room'
  );
  const [targetRoomId, setTargetRoomId] = useState<string>('');
  const [appliedId, setAppliedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSurface(initialSurface);
    setCategoryFilter('Все');
    setAppliedId(null);

    if (selection?.type === 'wall') {
      setWallTargetMode('selected_wall');
    } else if (selection?.type === 'room') {
      setWallTargetMode('room_walls');
      setFloorTargetMode('room');
      setTargetRoomId(selection.id);
    } else {
      setWallTargetMode(rooms.length > 0 ? 'room_walls' : 'all_walls');
      setFloorTargetMode(rooms.length > 0 ? 'room' : 'all_rooms');
    }

    if (selection?.type !== 'room' && rooms.length > 0) {
      setTargetRoomId((prev) =>
        rooms.some((r) => r.id === prev) ? prev : rooms[0].id
      );
    }
  }, [isOpen, initialSurface, selection, rooms]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const categories = useMemo(() => {
    const list = FINISHING_MATERIALS_CATALOG.filter((m) => m.surface === surface).map(
      (m) => m.category
    );
    return ['Все', ...Array.from(new Set(list))];
  }, [surface]);

  const filteredMaterials = useMemo(() => {
    return FINISHING_MATERIALS_CATALOG.filter(
      (m) =>
        m.surface === surface &&
        (categoryFilter === 'Все' || m.category === categoryFilter)
    );
  }, [surface, categoryFilter]);

  if (!isOpen) return null;

  const selectedWall =
    selection?.type === 'wall'
      ? walls.find((w) => w.id === selection.id) || null
      : null;
  const activeRoom =
    rooms.find((r) => r.id === targetRoomId) || rooms[0] || null;

  const handleApply = (mat: FinishingMaterial) => {
    if (mat.surface === 'wall') {
      const target =
        wallTargetMode === 'selected_wall' && selectedWall
          ? 'selected_wall'
          : wallTargetMode === 'room_walls' && activeRoom
            ? { roomId: activeRoom.id }
            : 'all_walls';
      onApplyWallMaterial(
        target,
        mat.textureType as WallMaterialType,
        mat.color,
        mat.id,
        mat.name
      );
    } else {
      const target =
        floorTargetMode === 'room' && activeRoom
          ? { roomId: activeRoom.id }
          : 'all_rooms';
      onApplyFloorMaterial(
        target,
        mat.textureType as FloorMaterialType,
        mat.color,
        mat.id,
        mat.name
      );
    }
    setAppliedId(mat.id);
  };

  const isCurrentlyActive = (mat: FinishingMaterial): boolean => {
    if (appliedId === mat.id) return true;
    if (mat.surface === 'wall' && wallTargetMode === 'selected_wall' && selectedWall) {
      return selectedWall.materialId === mat.id;
    }
    if (mat.surface === 'floor' && floorTargetMode === 'room' && activeRoom) {
      return activeRoom.floorMaterialId === mat.id;
    }
    return false;
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="materials-store-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-slate-50/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Store className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="materials-store-title"
                  className="text-base font-bold text-slate-900 truncate"
                >
                  Магазин отделочных материалов
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-[#15803D]/10 text-[#15803D] text-[11px] font-bold">
                  Lemana Pro
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                Обои, 3D-панели, плитка, кирпич, ламинат, линолеум и ковролин с отображением в 3D
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть магазин отделки"
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Surface Switcher & Target Selector */}
        <div className="px-5 py-3 border-b border-slate-200 bg-white flex flex-col gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Wall vs Floor Toggle */}
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setSurface('wall');
                  setCategoryFilter('Все');
                }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  surface === 'wall'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <PaintRoller className="w-3.5 h-3.5 text-[#15803D]" />
                <span>Для стен</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSurface('floor');
                  setCategoryFilter('Все');
                }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  surface === 'floor'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-[#15803D]" />
                <span>Для пола</span>
              </button>
            </div>

            {/* Target Selector ("Куда применить") */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium">Применить к:</span>

              {surface === 'wall' ? (
                <>
                  {selectedWall && (
                    <button
                      type="button"
                      onClick={() => setWallTargetMode('selected_wall')}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                        wallTargetMode === 'selected_wall'
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Выбранная стена
                    </button>
                  )}
                  {rooms.length > 0 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setWallTargetMode('room_walls')}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                          wallTargetMode === 'room_walls'
                            ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Стены комнаты
                      </button>
                      {wallTargetMode === 'room_walls' && (
                        <select
                          value={activeRoom?.id || ''}
                          onChange={(e) => setTargetRoomId(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#2563EB]"
                        >
                          {rooms.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setWallTargetMode('all_walls')}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      wallTargetMode === 'all_walls'
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Все стены
                  </button>
                </>
              ) : (
                <>
                  {rooms.length > 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setFloorTargetMode('room')}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                          floorTargetMode === 'room'
                            ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Комната
                      </button>
                      {floorTargetMode === 'room' && (
                        <select
                          value={activeRoom?.id || ''}
                          onChange={(e) => setTargetRoomId(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#2563EB]"
                        >
                          {rooms.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name} ({r.area.toFixed(1)} м²)
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => setFloorTargetMode('all_rooms')}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                          floorTargetMode === 'all_rooms'
                            ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Вся квартира
                      </button>
                    </>
                  ) : (
                    <span className="text-amber-600 font-medium">
                      Нарисуйте хотя бы одну замкнутую комнату
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Subcategory Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto cad-scroll pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-[#15803D] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Materials Grid */}
        <div className="flex-1 overflow-y-auto cad-scroll p-5 bg-slate-50/50">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredMaterials.map((mat) => {
              const previewUrl = getMaterialPreviewDataUrl(
                mat.surface,
                mat.textureType,
                mat.color
              );
              const isActive = isCurrentlyActive(mat);
              const disabled =
                (mat.surface === 'floor' && rooms.length === 0) ||
                (mat.surface === 'wall' && walls.length === 0);

              return (
                <div
                  key={mat.id}
                  className={`rounded-xl border bg-white p-3 flex flex-col justify-between gap-3 transition-all ${
                    isActive
                      ? 'border-[#15803D] ring-2 ring-[#15803D]/15 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      style={{
                        backgroundColor: mat.color,
                        backgroundImage: previewUrl ? `url(${previewUrl})` : undefined,
                        backgroundSize: 'cover',
                      }}
                      className="w-14 h-14 rounded-lg border border-slate-300/90 shrink-0 shadow-inner"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-[#15803D] mb-0.5">
                        {mat.category}
                      </div>
                      <div className="text-xs font-bold text-slate-900 leading-snug">
                        {mat.name}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        {mat.specs}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
                    <span className="text-xs font-mono-num font-bold text-slate-800">
                      {mat.priceLabel}
                    </span>

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleApply(mat)}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 ${
                        isActive
                          ? 'bg-[#15803D] text-white'
                          : 'bg-slate-100 hover:bg-[#15803D] text-slate-800 hover:text-white'
                      }`}
                    >
                      {isActive && <Check className="w-3.5 h-3.5" />}
                      <span>{isActive ? 'Применено' : 'Применить'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-slate-500">
            Фактуры отображаются в «3D Виде» и в «Прогулке». Оттенок можно дополнительно подстроить в правой панели.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors shrink-0"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
};
