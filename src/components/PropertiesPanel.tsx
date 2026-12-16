import React from 'react';
import { Copy, RotateCcw, RotateCw, Store, Trash2 } from 'lucide-react';
import {
  FLOOR_MATERIALS,
  FURNITURE_COLOR_SWATCHES,
  WALL_COLOR_SWATCHES,
  WALL_MATERIALS,
} from '../data/catalog';
import {
  DetectedRoom,
  FloorMaterialType,
  FloorPlan,
  FurnitureItem,
  MaterialSurface,
  Opening,
  RoomMeta,
  SelectionTarget,
  Wall,
  WallMaterialType,
} from '../types/planner';
import { clamp, dist, findWallsForRoom } from '../utils/geometry';
import { getMaterialPreviewDataUrl } from '../utils/textures3d';
import {
  findFinishOption,
  FinishOption,
  getWallFinishOptions,
} from '../utils/estimate';

interface PropertiesPanelProps {
  plan: FloorPlan;
  rooms: DetectedRoom[];
  selection: SelectionTarget;
  unit: 'm' | 'cm';
  onUnitChange: (u: 'm' | 'cm') => void;
  onSelect: (sel: SelectionTarget) => void;
  onUpdateDefaults: (patch: Partial<Pick<FloorPlan, 'defaultWallHeight' | 'defaultWallThickness'>>) => void;
  onResizeWallLength: (wallId: string, newLengthMeters: number) => void;
  onUpdateWallProps: (wallId: string, patch: Partial<Pick<Wall, 'thickness' | 'height' | 'color' | 'material' | 'materialId'>>) => void;
  onApplyWallFinishToAll: (material: WallMaterialType, color: string, materialId?: string) => void;
  onDeleteWall: (wallId: string) => void;
  onUpdateOpening: (id: string, patch: Partial<Opening>) => void;
  onDeleteOpening: (id: string) => void;
  onUpdateFurniture: (id: string, patch: Partial<FurnitureItem>, commit?: boolean) => void;
  onDuplicateFurniture: (id: string) => void;
  onDeleteFurniture: (id: string) => void;
  onUpdateRoomMeta: (room: DetectedRoom, patch: Partial<Pick<RoomMeta, 'name' | 'floorMaterial' | 'floorColor' | 'floorMaterialId' | 'wallMaterial' | 'wallColor' | 'wallMaterialId'>>) => void;
  onApplyRoomWallOption?: (roomId: string, option: FinishOption) => void;
  onOpenMaterialsStore: (surface?: MaterialSurface) => void;
}

function NumberField({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix: string;
  onChange: (val: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-slate-500">{label}</span>
      <div className="flex items-center rounded-md border border-slate-200 bg-white px-2.5 py-1.5 focus-within:border-[#2563EB]">
        <input
          type="number"
          value={Number(value.toFixed(2))}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            if (!isNaN(v)) onChange(clamp(v, min, max));
          }}
          className="w-full bg-transparent text-xs font-mono-num font-semibold text-slate-900 outline-none"
        />
        <span className="text-[11px] text-slate-400 ml-1 shrink-0">{suffix}</span>
      </div>
    </label>
  );
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  plan,
  rooms,
  selection,
  unit,
  onUnitChange,
  onSelect,
  onUpdateDefaults,
  onResizeWallLength,
  onUpdateWallProps,
  onApplyWallFinishToAll,
  onDeleteWall,
  onUpdateOpening,
  onDeleteOpening,
  onUpdateFurniture,
  onDuplicateFurniture,
  onDeleteFurniture,
  onUpdateRoomMeta,
  onApplyRoomWallOption,
  onOpenMaterialsStore,
}) => {
  const wallFinishOptions = React.useMemo(() => getWallFinishOptions(), []);
  const selectedWall =
    selection?.type === 'wall'
      ? plan.walls.find((w) => w.id === selection.id)
      : null;
  const selectedOpening =
    selection?.type === 'opening'
      ? plan.openings.find((o) => o.id === selection.id)
      : null;
  const selectedFurniture =
    selection?.type === 'furniture'
      ? plan.furniture.find((f) => f.id === selection.id)
      : null;
  const selectedRoom =
    selection?.type === 'room'
      ? rooms.find((r) => r.id === selection.id)
      : null;

  const isCm = unit === 'cm';
  const toDisplay = (meters: number) => (isCm ? meters * 100 : meters);
  const fromDisplay = (val: number) => (isCm ? val / 100 : val);
  const unitLabel = isCm ? 'см' : 'м';

  return (
    <aside className="w-[240px] lg:w-[284px] shrink-0 bg-white border-l border-slate-200 flex flex-col h-full overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
        <h2 className="text-xs font-semibold text-slate-700">
          {selectedWall
            ? 'Свойства стены'
            : selectedOpening
              ? selectedOpening.type === 'door'
                ? 'Свойства двери'
                : 'Свойства окна'
              : selectedFurniture
                ? 'Свойства мебели'
                : selectedRoom
                  ? 'Свойства комнаты'
                  : 'Параметры проекта'}
        </h2>

        {/* Unit switcher м / см */}
        <div className="flex items-center gap-0.5 rounded-md bg-slate-100 p-0.5">
          <button
            type="button"
            onClick={() => onUnitChange('m')}
            className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors ${
              unit === 'm' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            м
          </button>
          <button
            type="button"
            onClick={() => onUnitChange('cm')}
            className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors ${
              unit === 'cm' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            см
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto cad-scroll p-4 flex flex-col gap-4">
        {/* WALL INSPECTOR */}
        {selectedWall && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <NumberField
                label="Длина"
                value={toDisplay(dist(selectedWall.start, selectedWall.end))}
                min={isCm ? 20 : 0.2}
                max={isCm ? 4000 : 40}
                step={isCm ? 5 : 0.05}
                suffix={unitLabel}
                onChange={(v) => onResizeWallLength(selectedWall.id, fromDisplay(v))}
              />
              <NumberField
                label="Высота"
                value={toDisplay(selectedWall.height)}
                min={isCm ? 100 : 1.0}
                max={isCm ? 600 : 6.0}
                step={isCm ? 5 : 0.05}
                suffix={unitLabel}
                onChange={(v) =>
                  onUpdateWallProps(selectedWall.id, { height: fromDisplay(v) })
                }
              />
            </div>

            <NumberField
              label="Толщина стены"
              value={selectedWall.thickness * 100}
              min={5}
              max={60}
              step={1}
              suffix="см"
              onChange={(v) =>
                onUpdateWallProps(selectedWall.id, { thickness: v / 100 })
              }
            />

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-slate-500">
                Фактура стены (3D)
              </span>
              <div className="grid grid-cols-2 gap-1">
                {(Object.keys(WALL_MATERIALS) as WallMaterialType[]).map((matKey) => {
                  const mat = WALL_MATERIALS[matKey];
                  const curType = selectedWall.material || 'paint';
                  const active = curType === matKey;
                  const previewUrl = getMaterialPreviewDataUrl(
                    'wall',
                    matKey,
                    active ? selectedWall.color : mat.defaultColor
                  );
                  return (
                    <button
                      key={matKey}
                      type="button"
                      onClick={() =>
                        onUpdateWallProps(selectedWall.id, {
                          material: matKey,
                          materialId: undefined,
                          color:
                            curType === 'paint' &&
                            selectedWall.color.toUpperCase() === '#F5F3EE'
                              ? mat.defaultColor
                              : selectedWall.color,
                        })
                      }
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-[11px] font-medium text-left transition-colors ${
                        active
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span
                        style={{
                          backgroundColor: active
                            ? selectedWall.color
                            : mat.defaultColor,
                          backgroundImage: previewUrl
                            ? `url(${previewUrl})`
                            : undefined,
                          backgroundSize: 'cover',
                        }}
                        className="w-4 h-4 rounded border border-slate-300 shrink-0"
                      />
                      <span className="truncate">{mat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-medium text-slate-500">
                Цвет отделки стены
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {WALL_COLOR_SWATCHES.map((sw) => (
                  <button
                    key={sw.value}
                    type="button"
                    title={sw.label}
                    onClick={() =>
                      onUpdateWallProps(selectedWall.id, {
                        color: sw.value,
                        materialId: undefined,
                      })
                    }
                    style={{ backgroundColor: sw.value }}
                    className={`w-7 h-7 rounded-md border transition-transform ${
                      selectedWall.color.toLowerCase() === sw.value.toLowerCase()
                        ? 'border-[#2563EB] ring-2 ring-[#2563EB]/25 scale-105'
                        : 'border-slate-300 hover:scale-105'
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={selectedWall.color}
                  onChange={(e) =>
                    onUpdateWallProps(selectedWall.id, {
                      color: e.target.value,
                      materialId: undefined,
                    })
                  }
                  aria-label="Свой цвет стены"
                  className="w-7 h-7 rounded-md border border-slate-200 cursor-pointer bg-transparent p-0"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => onOpenMaterialsStore('wall')}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#15803D] bg-[#15803D]/10 hover:bg-[#15803D]/15 border border-[#15803D]/25 rounded-lg transition-colors"
              >
                <Store className="w-3.5 h-3.5" />
                <span>Магазин отделки Lemana Pro</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onApplyWallFinishToAll(
                    selectedWall.material || 'paint',
                    selectedWall.color,
                    selectedWall.materialId
                  )
                }
                className="w-full px-3 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Применить эту отделку ко всем стенам
              </button>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onDeleteWall(selectedWall.id)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Удалить стену</span>
              </button>
            </div>
          </>
        )}

        {/* OPENING (DOOR / WINDOW) INSPECTOR */}
        {selectedOpening && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <NumberField
                label="Ширина"
                value={toDisplay(selectedOpening.width)}
                min={isCm ? 40 : 0.4}
                max={isCm ? 350 : 3.5}
                step={isCm ? 5 : 0.05}
                suffix={unitLabel}
                onChange={(v) =>
                  onUpdateOpening(selectedOpening.id, { width: fromDisplay(v) })
                }
              />
              <NumberField
                label="Высота"
                value={toDisplay(selectedOpening.height)}
                min={isCm ? 40 : 0.4}
                max={isCm ? 260 : 2.6}
                step={isCm ? 5 : 0.05}
                suffix={unitLabel}
                onChange={(v) =>
                  onUpdateOpening(selectedOpening.id, { height: fromDisplay(v) })
                }
              />
            </div>

            {selectedOpening.type === 'window' && (
              <NumberField
                label="Высота подоконника"
                value={toDisplay(selectedOpening.sillHeight)}
                min={isCm ? 10 : 0.1}
                max={isCm ? 180 : 1.8}
                step={isCm ? 5 : 0.05}
                suffix={unitLabel}
                onChange={(v) =>
                  onUpdateOpening(selectedOpening.id, {
                    sillHeight: fromDisplay(v),
                  })
                }
              />
            )}

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                <span>Положение вдоль стены</span>
                <span className="font-mono-num text-slate-800">
                  {Math.round(selectedOpening.position * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.08}
                max={0.92}
                step={0.01}
                value={selectedOpening.position}
                onChange={(e) =>
                  onUpdateOpening(selectedOpening.id, {
                    position: parseFloat(e.target.value),
                  })
                }
                className="accent-[#2563EB]"
              />
            </label>

            {selectedOpening.type === 'door' && (
              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-medium text-slate-500">
                  Направление открывания
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateOpening(selectedOpening.id, {
                        hinge: selectedOpening.hinge === 'left' ? 'right' : 'left',
                      })
                    }
                    className="px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors"
                  >
                    {selectedOpening.hinge === 'left'
                      ? 'Петли слева'
                      : 'Петли справа'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateOpening(selectedOpening.id, {
                        swing: selectedOpening.swing === 1 ? -1 : 1,
                      })
                    }
                    className="px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors"
                  >
                    {selectedOpening.swing === 1
                      ? 'Внутрь / Сторона А'
                      : 'Наружу / Сторона Б'}
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-slate-500">
                Цвет рамы / полотна
              </span>
              <div className="flex items-center gap-1.5">
                {['#FFFFFF', '#D8CFC2', '#6B4F3B', '#334155', '#1E293B'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onUpdateOpening(selectedOpening.id, { color: c })}
                    style={{ backgroundColor: c }}
                    className={`w-7 h-7 rounded-md border ${
                      selectedOpening.color.toLowerCase() === c.toLowerCase()
                        ? 'border-[#2563EB] ring-2 ring-[#2563EB]/25'
                        : 'border-slate-300'
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={selectedOpening.color}
                  onChange={(e) =>
                    onUpdateOpening(selectedOpening.id, { color: e.target.value })
                  }
                  className="w-7 h-7 rounded-md border border-slate-200 cursor-pointer bg-transparent p-0"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onDeleteOpening(selectedOpening.id)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {selectedOpening.type === 'door' ? 'Удалить дверь' : 'Удалить окно'}
                </span>
              </button>
            </div>
          </>
        )}

        {/* FURNITURE INSPECTOR */}
        {selectedFurniture && (
          <>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-slate-500">
                Название предмета
              </span>
              <input
                type="text"
                value={selectedFurniture.name}
                onChange={(e) =>
                  onUpdateFurniture(selectedFurniture.id, { name: e.target.value }, true)
                }
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-[#2563EB] outline-none"
              />
            </label>

            <div className="grid grid-cols-3 gap-2">
              <NumberField
                label="Ширина"
                value={toDisplay(selectedFurniture.width)}
                min={isCm ? 20 : 0.2}
                max={isCm ? 500 : 5.0}
                step={isCm ? 5 : 0.05}
                suffix={unitLabel}
                onChange={(v) =>
                  onUpdateFurniture(
                    selectedFurniture.id,
                    { width: fromDisplay(v) },
                    true
                  )
                }
              />
              <NumberField
                label="Глубина"
                value={toDisplay(selectedFurniture.depth)}
                min={isCm ? 20 : 0.2}
                max={isCm ? 500 : 5.0}
                step={isCm ? 5 : 0.05}
                suffix={unitLabel}
                onChange={(v) =>
                  onUpdateFurniture(
                    selectedFurniture.id,
                    { depth: fromDisplay(v) },
                    true
                  )
                }
              />
              <NumberField
                label="Высота"
                value={toDisplay(selectedFurniture.height)}
                min={isCm ? 1 : 0.01}
                max={isCm ? 300 : 3.0}
                step={isCm ? 5 : 0.05}
                suffix={unitLabel}
                onChange={(v) =>
                  onUpdateFurniture(
                    selectedFurniture.id,
                    { height: fromDisplay(v) },
                    true
                  )
                }
              />
            </div>

            <div className="flex flex-col gap-2">
              <NumberField
                label="Угол поворота"
                value={selectedFurniture.rotation}
                min={-360}
                max={360}
                step={15}
                suffix="°"
                onChange={(v) =>
                  onUpdateFurniture(
                    selectedFurniture.id,
                    { rotation: ((v % 360) + 360) % 360 },
                    true
                  )
                }
              />
              <div className="grid grid-cols-4 gap-1">
                {[-90, -15, 15, 90].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() =>
                      onUpdateFurniture(
                        selectedFurniture.id,
                        {
                          rotation:
                            (((selectedFurniture.rotation + delta) % 360) + 360) %
                            360,
                        },
                        true
                      )
                    }
                    className="flex items-center justify-center gap-0.5 py-1.5 text-[11px] font-mono-num font-semibold rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors"
                  >
                    {delta < 0 ? (
                      <RotateCcw className="w-3 h-3" />
                    ) : (
                      <RotateCw className="w-3 h-3" />
                    )}
                    <span>{delta > 0 ? `+${delta}°` : `${delta}°`}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-medium text-slate-500">
                Основной цвет / материал
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {FURNITURE_COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      onUpdateFurniture(selectedFurniture.id, { color: c }, true)
                    }
                    style={{ backgroundColor: c }}
                    className={`w-6 h-6 rounded-md border ${
                      selectedFurniture.color.toLowerCase() === c.toLowerCase()
                        ? 'border-[#2563EB] ring-2 ring-[#2563EB]/25'
                        : 'border-slate-300'
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={selectedFurniture.color}
                  onChange={(e) =>
                    onUpdateFurniture(
                      selectedFurniture.id,
                      { color: e.target.value },
                      true
                    )
                  }
                  className="w-6 h-6 rounded-md border border-slate-200 cursor-pointer bg-transparent p-0"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onDuplicateFurniture(selectedFurniture.id)}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Дублировать</span>
              </button>
              <button
                type="button"
                onClick={() => onDeleteFurniture(selectedFurniture.id)}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Удалить</span>
              </button>
            </div>
          </>
        )}

        {/* ROOM INSPECTOR */}
        {selectedRoom && (
          <>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-slate-500">
                Название комнаты
              </span>
              <input
                type="text"
                value={selectedRoom.name}
                onChange={(e) =>
                  onUpdateRoomMeta(selectedRoom, { name: e.target.value })
                }
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-[#2563EB] outline-none"
              />
            </label>

            <div className="flex items-center justify-between py-2 border-y border-slate-100">
              <span className="text-xs text-slate-500">Расчётная площадь</span>
              <span className="text-sm font-mono-num font-bold text-slate-900">
                {selectedRoom.area.toFixed(2)} м²
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-slate-500">
                Покрытие пола (3D и 2D)
              </span>
              <div className="flex flex-col gap-1">
                {(Object.keys(FLOOR_MATERIALS) as FloorMaterialType[]).map((matKey) => {
                  const mat = FLOOR_MATERIALS[matKey];
                  const active = selectedRoom.floorMaterial === matKey;
                  const previewUrl = getMaterialPreviewDataUrl(
                    'floor',
                    matKey,
                    active ? selectedRoom.floorColor : mat.defaultColor
                  );
                  return (
                    <button
                      key={matKey}
                      type="button"
                      onClick={() =>
                        onUpdateRoomMeta(selectedRoom, {
                          floorMaterial: matKey,
                          floorColor: mat.defaultColor,
                          floorMaterialId: undefined,
                        })
                      }
                      className={`flex items-center justify-between px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          style={{
                            backgroundColor: active
                              ? selectedRoom.floorColor
                              : mat.defaultColor,
                            backgroundImage: previewUrl
                              ? `url(${previewUrl})`
                              : undefined,
                            backgroundSize: 'cover',
                          }}
                          className="w-5 h-5 rounded border border-slate-300 shrink-0"
                        />
                        <span>{mat.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center justify-between pt-1">
              <span className="text-xs font-medium text-slate-600">
                Оттенок пола
              </span>
              <input
                type="color"
                value={selectedRoom.floorColor}
                onChange={(e) =>
                  onUpdateRoomMeta(selectedRoom, {
                    floorColor: e.target.value,
                    floorMaterialId: undefined,
                  })
                }
                className="w-8 h-7 rounded border border-slate-200 cursor-pointer bg-transparent p-0"
              />
            </label>

            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-slate-500">
                  Отделка стен комнаты (для 3D и сметы)
                </span>
                <select
                  value={(() => {
                    if (selectedRoom.wallMaterialId) {
                      return `cat:${selectedRoom.wallMaterialId}`;
                    }
                    if (selectedRoom.wallMaterial) {
                      return `base:${selectedRoom.wallMaterial}`;
                    }
                    const roomWalls = findWallsForRoom(selectedRoom, plan.walls);
                    const first = roomWalls[0];
                    if (first?.materialId) return `cat:${first.materialId}`;
                    if (first?.material) return `base:${first.material}`;
                    return 'base:paint';
                  })()}
                  onChange={(e) => {
                    const opt = findFinishOption(e.target.value);
                    if (opt && onApplyRoomWallOption) {
                      onApplyRoomWallOption(selectedRoom.id, opt);
                    }
                  }}
                  className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#2563EB] outline-none"
                >
                  <optgroup label="Базовая отделка">
                    {wallFinishOptions
                      .filter((o) => o.group === 'base')
                      .map((o) => (
                        <option key={o.key} value={o.key}>
                          {o.label}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Lemana Pro (каталог)">
                    {wallFinishOptions
                      .filter((o) => o.group === 'lemana')
                      .map((o) => (
                        <option key={o.key} value={o.key}>
                          {o.label}
                        </option>
                      ))}
                  </optgroup>
                </select>
              </label>

              <button
                type="button"
                onClick={() => onOpenMaterialsStore('floor')}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#15803D] bg-[#15803D]/10 hover:bg-[#15803D]/15 border border-[#15803D]/25 rounded-lg transition-colors"
              >
                <Store className="w-3.5 h-3.5" />
                <span>Пол в магазине Lemana Pro</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenMaterialsStore('wall')}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                <span>Отделка стен этой комнаты</span>
              </button>
            </div>
          </>
        )}

        {/* EMPTY SELECTION: PROJECT DEFAULTS & ROOM LIST */}
        {!selectedWall && !selectedOpening && !selectedFurniture && !selectedRoom && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <NumberField
                label="Высота стен"
                value={toDisplay(plan.defaultWallHeight)}
                min={isCm ? 180 : 1.8}
                max={isCm ? 500 : 5.0}
                step={isCm ? 5 : 0.05}
                suffix={unitLabel}
                onChange={(v) =>
                  onUpdateDefaults({ defaultWallHeight: fromDisplay(v) })
                }
              />
              <NumberField
                label="Толщина стен"
                value={plan.defaultWallThickness * 100}
                min={6}
                max={50}
                step={1}
                suffix="см"
                onChange={(v) =>
                  onUpdateDefaults({ defaultWallThickness: v / 100 })
                }
              />
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Помещения на плане
                </span>
                <span className="text-xs font-mono-num text-slate-500">
                  {rooms.length}
                </span>
              </div>

              {rooms.length === 0 ? (
                <p className="text-xs text-slate-500 leading-relaxed">
                  Замкните контур из стен или используйте инструмент «Добавить комнату», чтобы автоматически рассчитать площадь.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {rooms.map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => onSelect({ type: 'room', id: room.id })}
                      className="flex items-center justify-between px-3 py-2 text-left hover:bg-slate-50 transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          style={{ backgroundColor: room.floorColor }}
                          className="w-3 h-3 rounded-sm border border-slate-300 shrink-0"
                        />
                        <span className="text-xs font-medium text-slate-800 truncate">
                          {room.name}
                        </span>
                      </span>
                      <span className="text-xs font-mono-num font-semibold text-slate-600 ml-2 shrink-0">
                        {room.area.toFixed(1)} м²
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onOpenMaterialsStore('wall')}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#15803D] bg-[#15803D]/10 hover:bg-[#15803D]/15 border border-[#15803D]/25 rounded-lg transition-colors"
              >
                <Store className="w-3.5 h-3.5" />
                <span>Магазин отделки Lemana Pro</span>
              </button>
              <p className="text-xs text-slate-500 leading-relaxed">
                Нажмите на любой объект на плане (стену, комнату, дверь, окно или мебель), чтобы изменить его точные размеры и материалы.
              </p>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
