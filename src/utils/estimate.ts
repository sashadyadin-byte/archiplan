import priceCatalog from '../data/priceCatalog.json';
import {
  CATEGORY_LABELS,
  FLOOR_MATERIALS,
  FURNITURE_CATALOG,
  WALL_MATERIALS,
} from '../data/catalog';
import { FINISHING_MATERIALS_CATALOG } from '../data/materialsCatalog';
import {
  DetectedRoom,
  EstimateSettings,
  FloorMaterialType,
  FloorPlan,
  FurnitureCategory,
  FurnitureKind,
  Wall,
  WallMaterialType,
} from '../types/planner';
import { dist, findWallsForRoom, projectPointOnSegment } from './geometry';

export interface FinishOption {
  key: string; // "cat:<id>" or "base:<type>"
  label: string;
  group: 'base' | 'lemana';
  surface: 'floor' | 'wall';
  textureType: FloorMaterialType | WallMaterialType;
  color: string;
  materialId?: string;
  defaultPrice: number;
  store: string;
  category: string;
}

export interface RoomEstimateRow {
  roomId: string;
  roomName: string;
  floorAreaNet: number;
  floorWastePercent: number;
  floorAreaWithWaste: number;
  floorMaterialKey: string;
  floorMaterialName: string;
  floorUnitPrice: number;
  floorTotal: number;
  floorStoreUrl: string;
  perimeter: number;
  wallHeight: number;
  grossWallArea: number;
  openingsDeductedArea: number;
  openingsCount: number;
  wallAreaNet: number;
  wallWastePercent: number;
  wallAreaWithWaste: number;
  wallMaterialKey: string;
  wallMaterialName: string;
  wallUnitPrice: number;
  wallTotal: number;
  wallStoreUrl: string;
  roomTotal: number;
}

export interface SpecEstimateRow {
  key: string;
  priceKey: string;
  section: 'floor' | 'wall' | 'opening' | 'furniture';
  sectionLabel: string;
  name: string;
  storeOrCategory: string;
  dimensions: string;
  qtyNet: number;
  wastePercent: number;
  qtyWithWaste: number;
  unit: string;
  unitPrice: number;
  total: number;
  editableWaste: boolean;
  storeBrand: 'lemana' | 'hoff';
  storeUrl: string;
}

export interface PlanEstimateResult {
  roomRows: RoomEstimateRow[];
  specRows: SpecEstimateRow[];
  totalFloorAreaNet: number;
  totalFloorAreaWithWaste: number;
  totalWallAreaNet: number;
  totalWallAreaWithWaste: number;
  floorTotalCost: number;
  wallTotalCost: number;
  openingsTotalCost: number;
  furnitureTotalCost: number;
  grandTotalCost: number;
  furnitureCount: number;
  openingsCount: number;
}

export const DEFAULT_ESTIMATE_SETTINGS: EstimateSettings = {
  floorWastePercent: priceCatalog.defaults.floorWastePercent,
  wallWastePercent: priceCatalog.defaults.wallWastePercent,
  overrides: {},
};

export function normalizeEstimateSettings(
  settings?: Partial<EstimateSettings> | null
): EstimateSettings {
  return {
    floorWastePercent:
      typeof settings?.floorWastePercent === 'number' && !isNaN(settings.floorWastePercent)
        ? Math.max(0, Math.min(100, settings.floorWastePercent))
        : DEFAULT_ESTIMATE_SETTINGS.floorWastePercent,
    wallWastePercent:
      typeof settings?.wallWastePercent === 'number' && !isNaN(settings.wallWastePercent)
        ? Math.max(0, Math.min(100, settings.wallWastePercent))
        : DEFAULT_ESTIMATE_SETTINGS.wallWastePercent,
    overrides:
      settings?.overrides && typeof settings.overrides === 'object'
        ? settings.overrides
        : {},
  };
}

export function cleanProductSearchQuery(name: string): string {
  return name
    .replace(/\s*·\s*(Hoff|Lemana Pro)\s*/gi, ' ')
    .replace(/[«»"]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getStoreSearchUrl(
  name: string,
  brandHint?: 'lemana' | 'hoff'
): string {
  const q = cleanProductSearchQuery(name);
  if (brandHint === 'hoff' || /hoff/i.test(name)) {
    return `https://hoff.ru/search/?search=${encodeURIComponent(q)}`;
  }
  return `https://lemanapro.ru/search/?q=${encodeURIComponent(q)}`;
}

export function getFloorFinishOptions(): FinishOption[] {
  const base: FinishOption[] = (Object.keys(FLOOR_MATERIALS) as FloorMaterialType[]).map(
    (matKey) => {
      const mat = FLOOR_MATERIALS[matKey];
      const priceMap = priceCatalog.floorMaterials as Record<string, { price: number }>;
      return {
        key: `base:${matKey}`,
        label: mat.label,
        group: 'base',
        surface: 'floor',
        textureType: matKey,
        color: mat.defaultColor,
        defaultPrice: priceMap[matKey]?.price ?? 950,
        store: 'Lemana Pro',
        category: 'Напольное покрытие',
      };
    }
  );

  const lemana: FinishOption[] = FINISHING_MATERIALS_CATALOG.filter(
    (m) => m.surface === 'floor'
  ).map((m) => {
    const catMap = priceCatalog.catalogMaterials as Record<string, { price: number }>;
    return {
      key: `cat:${m.id}`,
      label: m.name,
      group: 'lemana',
      surface: 'floor',
      textureType: m.textureType as FloorMaterialType,
      color: m.color,
      materialId: m.id,
      defaultPrice: catMap[m.id]?.price ?? 1000,
      store: m.brand,
      category: m.category,
    };
  });

  return [...base, ...lemana];
}

export function getWallFinishOptions(): FinishOption[] {
  const base: FinishOption[] = (Object.keys(WALL_MATERIALS) as WallMaterialType[]).map(
    (matKey) => {
      const mat = WALL_MATERIALS[matKey];
      const priceMap = priceCatalog.wallMaterials as Record<string, { price: number }>;
      return {
        key: `base:${matKey}`,
        label: mat.label,
        group: 'base',
        surface: 'wall',
        textureType: matKey,
        color: mat.defaultColor,
        defaultPrice: priceMap[matKey]?.price ?? 380,
        store: 'Lemana Pro',
        category: 'Отделка стен',
      };
    }
  );

  const lemana: FinishOption[] = FINISHING_MATERIALS_CATALOG.filter(
    (m) => m.surface === 'wall'
  ).map((m) => {
    const catMap = priceCatalog.catalogMaterials as Record<string, { price: number }>;
    return {
      key: `cat:${m.id}`,
      label: m.name,
      group: 'lemana',
      surface: 'wall',
      textureType: m.textureType as WallMaterialType,
      color: m.color,
      materialId: m.id,
      defaultPrice: catMap[m.id]?.price ?? 450,
      store: m.brand,
      category: m.category,
    };
  });

  return [...base, ...lemana];
}

const FLOOR_OPTIONS = getFloorFinishOptions();
const WALL_OPTIONS = getWallFinishOptions();
const FLOOR_OPTION_MAP = new Map(FLOOR_OPTIONS.map((o) => [o.key, o]));
const WALL_OPTION_MAP = new Map(WALL_OPTIONS.map((o) => [o.key, o]));

export function findFinishOption(key: string): FinishOption | undefined {
  return FLOOR_OPTION_MAP.get(key) || WALL_OPTION_MAP.get(key);
}

function resolveRoomFloorKey(room: DetectedRoom): string {
  if (room.floorMaterialId && FLOOR_OPTION_MAP.has(`cat:${room.floorMaterialId}`)) {
    return `cat:${room.floorMaterialId}`;
  }
  return `base:${room.floorMaterial || 'laminate_light'}`;
}

function resolveRoomWallKey(room: DetectedRoom, walls: Wall[]): string {
  if (room.wallMaterialId && WALL_OPTION_MAP.has(`cat:${room.wallMaterialId}`)) {
    return `cat:${room.wallMaterialId}`;
  }
  if (room.wallMaterial && WALL_OPTION_MAP.has(`base:${room.wallMaterial}`)) {
    return `base:${room.wallMaterial}`;
  }

  // Infer from adjoining walls in the plan
  const roomWalls = findWallsForRoom(room, walls);
  if (roomWalls.length > 0) {
    const freq = new Map<string, number>();
    for (const w of roomWalls) {
      const k =
        w.materialId && WALL_OPTION_MAP.has(`cat:${w.materialId}`)
          ? `cat:${w.materialId}`
          : `base:${w.material || 'paint'}`;
      freq.set(k, (freq.get(k) || 0) + dist(w.start, w.end));
    }
    let bestKey = 'base:paint';
    let bestLen = -1;
    for (const [k, len] of freq.entries()) {
      if (len > bestLen) {
        bestLen = len;
        bestKey = k;
      }
    }
    return bestKey;
  }

  return 'base:paint';
}

export function calculateEstimate(
  plan: FloorPlan,
  rooms: DetectedRoom[]
): PlanEstimateResult {
  const settings = normalizeEstimateSettings(plan.estimateSettings);
  const overrides = settings.overrides;

  const roomRows: RoomEstimateRow[] = [];
  const floorGroups = new Map<
    string,
    {
      option: FinishOption;
      qtyNet: number;
      qtyWithWaste: number;
      total: number;
      wasteSum: number;
      roomCount: number;
    }
  >();
  const wallGroups = new Map<
    string,
    {
      option: FinishOption;
      qtyNet: number;
      qtyWithWaste: number;
      total: number;
      wasteSum: number;
      roomCount: number;
    }
  >();

  for (const room of rooms) {
    const poly = room.polygon;
    let perimeter = 0;
    let grossWallArea = 0;

    // Match each polygon edge to nearest plan wall to get accurate height
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const edgeLen = dist(a, b);
      perimeter += edgeLen;

      const edgeMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      let matchedWallHeight = plan.defaultWallHeight || 2.7;
      let bestDist = Infinity;
      for (const w of plan.walls) {
        const proj = projectPointOnSegment(edgeMid, w.start, w.end);
        if (proj.distance < 0.12 && proj.distance < bestDist) {
          bestDist = proj.distance;
          matchedWallHeight = w.height || plan.defaultWallHeight || 2.7;
        }
      }
      grossWallArea += edgeLen * matchedWallHeight;
    }

    // Subtract openings (doors and windows) located on the room's boundary edges
    let openingsDeductedArea = 0;
    let openingsCount = 0;
    for (const op of plan.openings) {
      const wall = plan.walls.find((w) => w.id === op.wallId);
      if (!wall) continue;
      const opCenter = {
        x: wall.start.x + (wall.end.x - wall.start.x) * op.position,
        y: wall.start.y + (wall.end.y - wall.start.y) * op.position,
      };
      let onBoundary = false;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        if (projectPointOnSegment(opCenter, a, b).distance < 0.09) {
          onBoundary = true;
          break;
        }
      }
      if (onBoundary) {
        openingsDeductedArea += op.width * op.height;
        openingsCount += 1;
      }
    }

    const avgWallHeight =
      perimeter > 0.05 ? grossWallArea / perimeter : plan.defaultWallHeight || 2.7;
    const wallAreaNet = Math.max(0, grossWallArea - openingsDeductedArea);

    // Floor finish & pricing
    const floorMaterialKey = resolveRoomFloorKey(room);
    const floorOption =
      FLOOR_OPTION_MAP.get(floorMaterialKey) || FLOOR_OPTIONS[0];
    const floorRowOverride = overrides[`room_floor:${room.id}`];
    const floorMatOverride = overrides[floorMaterialKey];

    const floorWastePercent =
      floorRowOverride?.wastePercent ??
      floorMatOverride?.wastePercent ??
      settings.floorWastePercent;
    const floorUnitPrice =
      floorRowOverride?.unitPrice ??
      floorMatOverride?.unitPrice ??
      floorOption.defaultPrice;
    const floorAreaWithWaste = room.area * (1 + floorWastePercent / 100);
    const floorTotal = Math.round(floorAreaWithWaste * floorUnitPrice);

    // Wall finish & pricing
    const wallMaterialKey = resolveRoomWallKey(room, plan.walls);
    const wallOption = WALL_OPTION_MAP.get(wallMaterialKey) || WALL_OPTIONS[0];
    const wallRowOverride = overrides[`room_wall:${room.id}`];
    const wallMatOverride = overrides[wallMaterialKey];

    const wallWastePercent =
      wallRowOverride?.wastePercent ??
      wallMatOverride?.wastePercent ??
      settings.wallWastePercent;
    const wallUnitPrice =
      wallRowOverride?.unitPrice ??
      wallMatOverride?.unitPrice ??
      wallOption.defaultPrice;
    const wallAreaWithWaste = wallAreaNet * (1 + wallWastePercent / 100);
    const wallTotal = Math.round(wallAreaWithWaste * wallUnitPrice);

    roomRows.push({
      roomId: room.id,
      roomName: room.name,
      floorAreaNet: room.area,
      floorWastePercent,
      floorAreaWithWaste,
      floorMaterialKey,
      floorMaterialName: floorOption.label,
      floorUnitPrice,
      floorTotal,
      floorStoreUrl: getStoreSearchUrl(floorOption.label, 'lemana'),
      perimeter,
      wallHeight: avgWallHeight,
      grossWallArea,
      openingsDeductedArea: Math.min(grossWallArea, openingsDeductedArea),
      openingsCount,
      wallAreaNet,
      wallWastePercent,
      wallAreaWithWaste,
      wallMaterialKey,
      wallMaterialName: wallOption.label,
      wallUnitPrice,
      wallTotal,
      wallStoreUrl: getStoreSearchUrl(wallOption.label, 'lemana'),
      roomTotal: floorTotal + wallTotal,
    });

    // Aggregate for summary spec
    const fg = floorGroups.get(floorMaterialKey) || {
      option: floorOption,
      qtyNet: 0,
      qtyWithWaste: 0,
      total: 0,
      wasteSum: 0,
      roomCount: 0,
    };
    fg.qtyNet += room.area;
    fg.qtyWithWaste += floorAreaWithWaste;
    fg.total += floorTotal;
    fg.wasteSum += floorWastePercent;
    fg.roomCount += 1;
    floorGroups.set(floorMaterialKey, fg);

    const wg = wallGroups.get(wallMaterialKey) || {
      option: wallOption,
      qtyNet: 0,
      qtyWithWaste: 0,
      total: 0,
      wasteSum: 0,
      roomCount: 0,
    };
    wg.qtyNet += wallAreaNet;
    wg.qtyWithWaste += wallAreaWithWaste;
    wg.total += wallTotal;
    wg.wasteSum += wallWastePercent;
    wg.roomCount += 1;
    wallGroups.set(wallMaterialKey, wg);
  }

  const specRows: SpecEstimateRow[] = [];

  for (const [matKey, g] of floorGroups.entries()) {
    const unitPrice =
      overrides[matKey]?.unitPrice ??
      (g.qtyWithWaste > 0.001
        ? Math.round(g.total / g.qtyWithWaste)
        : g.option.defaultPrice);
    const wastePercent =
      overrides[matKey]?.wastePercent ??
      Math.round((g.wasteSum / Math.max(1, g.roomCount)) * 10) / 10;

    specRows.push({
      key: `spec_floor:${matKey}`,
      priceKey: matKey,
      section: 'floor',
      sectionLabel: 'Напольные покрытия',
      name: g.option.label,
      storeOrCategory: `${g.option.store} · ${g.option.category}`,
      dimensions: `${g.roomCount} ${g.roomCount === 1 ? 'помещение' : 'помещ.'}`,
      qtyNet: g.qtyNet,
      wastePercent,
      qtyWithWaste: g.qtyWithWaste,
      unit: 'м²',
      unitPrice,
      total: g.total,
      editableWaste: true,
      storeBrand: 'lemana',
      storeUrl: getStoreSearchUrl(g.option.label, 'lemana'),
    });
  }

  for (const [matKey, g] of wallGroups.entries()) {
    const unitPrice =
      overrides[matKey]?.unitPrice ??
      (g.qtyWithWaste > 0.001
        ? Math.round(g.total / g.qtyWithWaste)
        : g.option.defaultPrice);
    const wastePercent =
      overrides[matKey]?.wastePercent ??
      Math.round((g.wasteSum / Math.max(1, g.roomCount)) * 10) / 10;

    specRows.push({
      key: `spec_wall:${matKey}`,
      priceKey: matKey,
      section: 'wall',
      sectionLabel: 'Отделка стен',
      name: g.option.label,
      storeOrCategory: `${g.option.store} · ${g.option.category}`,
      dimensions: `${g.roomCount} ${g.roomCount === 1 ? 'помещение' : 'помещ.'}`,
      qtyNet: g.qtyNet,
      wastePercent,
      qtyWithWaste: g.qtyWithWaste,
      unit: 'м²',
      unitPrice,
      total: g.total,
      editableWaste: true,
      storeBrand: 'lemana',
      storeUrl: getStoreSearchUrl(g.option.label, 'lemana'),
    });
  }

  // Group Openings (Doors & Windows)
  const openingGroups = new Map<
    string,
    {
      type: 'door' | 'window';
      w: number;
      h: number;
      count: number;
    }
  >();
  for (const op of plan.openings) {
    const gk = `opening:${op.type}:${op.width.toFixed(2)}x${op.height.toFixed(2)}`;
    const existing = openingGroups.get(gk);
    if (existing) {
      existing.count += 1;
    } else {
      openingGroups.set(gk, {
        type: op.type,
        w: op.width,
        h: op.height,
        count: 1,
      });
    }
  }

  for (const [gk, g] of openingGroups.entries()) {
    const catDef = priceCatalog.openings[g.type];
    const baseKey = `opening:${g.type}`;
    const unitPrice =
      overrides[gk]?.unitPrice ??
      overrides[baseKey]?.unitPrice ??
      catDef.price;
    const label =
      g.type === 'door'
        ? `Дверной блок ${g.w.toFixed(2)}×${g.h.toFixed(2)} м`
        : `Окно ПВХ ${g.w.toFixed(2)}×${g.h.toFixed(2)} м`;

    specRows.push({
      key: gk,
      priceKey: gk,
      section: 'opening',
      sectionLabel: 'Двери и окна',
      name: label,
      storeOrCategory: `${catDef.store} · ${g.type === 'door' ? 'Двери' : 'Окна'}`,
      dimensions: `${g.w.toFixed(2)}×${g.h.toFixed(2)} м`,
      qtyNet: g.count,
      wastePercent: 0,
      qtyWithWaste: g.count,
      unit: 'шт.',
      unitPrice,
      total: Math.round(g.count * unitPrice),
      editableWaste: false,
      storeBrand: 'lemana',
      storeUrl: getStoreSearchUrl(
        g.type === 'door' ? 'Межкомнатная дверь с коробкой' : 'Окно ПВХ пластиковое',
        'lemana'
      ),
    });
  }

  // Group Furniture
  const templateByKind = new Map(FURNITURE_CATALOG.map((t) => [t.kind, t]));
  const furniturePrices = priceCatalog.furniture as Record<FurnitureKind, number>;

  const furnitureGroups = new Map<
    string,
    {
      kind: FurnitureKind;
      name: string;
      category: FurnitureCategory;
      w: number;
      d: number;
      h: number;
      count: number;
    }
  >();

  for (const item of plan.furniture) {
    const gk = `furniture:${item.kind}:${item.name}:${item.width.toFixed(2)}x${item.depth.toFixed(2)}x${item.height.toFixed(2)}`;
    const existing = furnitureGroups.get(gk);
    if (existing) {
      existing.count += 1;
    } else {
      furnitureGroups.set(gk, {
        kind: item.kind,
        name: item.name,
        category: item.category,
        w: item.width,
        d: item.depth,
        h: item.height,
        count: 1,
      });
    }
  }

  for (const [gk, g] of furnitureGroups.entries()) {
    const tpl = templateByKind.get(g.kind);
    const kindKey = `furniture:${g.kind}`;
    const defaultPrice = furniturePrices[g.kind] ?? 12900;
    const unitPrice =
      overrides[gk]?.unitPrice ?? overrides[kindKey]?.unitPrice ?? defaultPrice;

    const brand =
      tpl?.brand ||
      (g.kind.startsWith('hoff_')
        ? 'hoff'
        : g.kind.startsWith('lemana_')
          ? 'lemana'
          : undefined);

    const storeLabel =
      brand === 'hoff'
        ? 'Hoff'
        : brand === 'lemana'
          ? 'Lemana Pro'
          : 'Базовый каталог';
    const catLabel = CATEGORY_LABELS[g.category] || 'Мебель';
    const searchBrand: 'lemana' | 'hoff' = brand === 'hoff' ? 'hoff' : 'lemana';

    specRows.push({
      key: gk,
      priceKey: gk,
      section: 'furniture',
      sectionLabel: 'Мебель и сантехника',
      name: g.name,
      storeOrCategory: `${storeLabel} · ${catLabel}`,
      dimensions: `${g.w.toFixed(2)}×${g.d.toFixed(2)}×${g.h.toFixed(2)} м`,
      qtyNet: g.count,
      wastePercent: 0,
      qtyWithWaste: g.count,
      unit: 'шт.',
      unitPrice,
      total: Math.round(g.count * unitPrice),
      editableWaste: false,
      storeBrand: searchBrand,
      storeUrl: getStoreSearchUrl(g.name, searchBrand),
    });
  }

  const totalFloorAreaNet = roomRows.reduce((s, r) => s + r.floorAreaNet, 0);
  const totalFloorAreaWithWaste = roomRows.reduce(
    (s, r) => s + r.floorAreaWithWaste,
    0
  );
  const totalWallAreaNet = roomRows.reduce((s, r) => s + r.wallAreaNet, 0);
  const totalWallAreaWithWaste = roomRows.reduce(
    (s, r) => s + r.wallAreaWithWaste,
    0
  );

  const floorTotalCost = roomRows.reduce((s, r) => s + r.floorTotal, 0);
  const wallTotalCost = roomRows.reduce((s, r) => s + r.wallTotal, 0);
  const openingsTotalCost = specRows
    .filter((r) => r.section === 'opening')
    .reduce((s, r) => s + r.total, 0);
  const furnitureTotalCost = specRows
    .filter((r) => r.section === 'furniture')
    .reduce((s, r) => s + r.total, 0);

  return {
    roomRows,
    specRows,
    totalFloorAreaNet,
    totalFloorAreaWithWaste,
    totalWallAreaNet,
    totalWallAreaWithWaste,
    floorTotalCost,
    wallTotalCost,
    openingsTotalCost,
    furnitureTotalCost,
    grandTotalCost:
      floorTotalCost + wallTotalCost + openingsTotalCost + furnitureTotalCost,
    furnitureCount: plan.furniture.length,
    openingsCount: plan.openings.length,
  };
}

export function formatRub(amount: number): string {
  return `${Math.round(amount).toLocaleString('ru-RU')} ₽`;
}

function csvCell(val: string | number): string {
  const s = String(val);
  if (/[;"\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildEstimateCsv(
  projectName: string,
  est: PlanEstimateResult
): string {
  const lines: string[] = [];
  lines.push(['Смета проекта', projectName].map(csvCell).join(';'));
  lines.push(
    [
      'Общая площадь пола (чистая / с запасом)',
      `${est.totalFloorAreaNet.toFixed(2)} м²`,
      `${est.totalFloorAreaWithWaste.toFixed(2)} м²`,
    ]
      .map(csvCell)
      .join(';')
  );
  lines.push(
    [
      'Общая площадь стен (чистая / с запасом)',
      `${est.totalWallAreaNet.toFixed(2)} м²`,
      `${est.totalWallAreaWithWaste.toFixed(2)} м²`,
    ]
      .map(csvCell)
      .join(';')
  );
  lines.push(['ИТОГО ПО СМЕТЕ (руб.)', est.grandTotalCost].map(csvCell).join(';'));
  lines.push('');

  lines.push('РАЗДЕЛ 1. РАСЧЁТ ПО КОМНАТАМ');
  lines.push(
    [
      'Комната',
      'Площадь пола (м²)',
      'Запас пол (%)',
      'Пол к закупке (м²)',
      'Покрытие пола',
      'Цена пола (₽/м²)',
      'Сумма пол (₽)',
      'Периметр (м)',
      'Вычет проёмов (м²)',
      'Стены чистые (м²)',
      'Запас стены (%)',
      'Стены к закупке (м²)',
      'Отделка стен',
      'Цена стен (₽/м²)',
      'Сумма стены (₽)',
      'Итого по комнате (₽)',
    ]
      .map(csvCell)
      .join(';')
  );

  for (const r of est.roomRows) {
    lines.push(
      [
        r.roomName,
        r.floorAreaNet.toFixed(2),
        r.floorWastePercent,
        r.floorAreaWithWaste.toFixed(2),
        r.floorMaterialName,
        r.floorUnitPrice,
        r.floorTotal,
        r.perimeter.toFixed(2),
        r.openingsDeductedArea.toFixed(2),
        r.wallAreaNet.toFixed(2),
        r.wallWastePercent,
        r.wallAreaWithWaste.toFixed(2),
        r.wallMaterialName,
        r.wallUnitPrice,
        r.wallTotal,
        r.roomTotal,
      ]
        .map(csvCell)
        .join(';')
    );
  }

  lines.push('');
  lines.push('РАЗДЕЛ 2. СВОДНАЯ СПЕЦИФИКАЦИЯ');
  lines.push(
    [
      'Раздел',
      'Наименование',
      'Магазин / Категория',
      'Габариты / Примечание',
      'Кол-во / Площадь чистая',
      'Запас (%)',
      'К закупке',
      'Ед.',
      'Цена за ед. (₽)',
      'Сумма (₽)',
    ]
      .map(csvCell)
      .join(';')
  );

  for (const s of est.specRows) {
    lines.push(
      [
        s.sectionLabel,
        s.name,
        s.storeOrCategory,
        s.dimensions,
        s.unit === 'м²' ? s.qtyNet.toFixed(2) : s.qtyNet,
        s.wastePercent,
        s.unit === 'м²' ? s.qtyWithWaste.toFixed(2) : s.qtyWithWaste,
        s.unit,
        s.unitPrice,
        s.total,
      ]
        .map(csvCell)
        .join(';')
    );
  }

  lines.push('');
  lines.push(
    'Ориентировочный расчёт по базовому прайсу каталога (цены можно редактировать вручную или загрузить свой прайс)'
  );

  return '\uFEFF' + lines.join('\r\n');
}

export function buildPriceTemplateCsv(): string {
  const lines: string[] = [];
  lines.push(
    ['Код', 'Наименование', 'Категория', 'Ед.изм.', 'Цена (руб)']
      .map(csvCell)
      .join(';')
  );

  for (const o of FLOOR_OPTIONS) {
    lines.push(
      [o.key, o.label, `Пол · ${o.category}`, 'м²', o.defaultPrice]
        .map(csvCell)
        .join(';')
    );
  }
  for (const o of WALL_OPTIONS) {
    lines.push(
      [o.key, o.label, `Стены · ${o.category}`, 'м²', o.defaultPrice]
        .map(csvCell)
        .join(';')
    );
  }

  lines.push(
    [
      'opening:door',
      priceCatalog.openings.door.name,
      'Проёмы',
      'шт.',
      priceCatalog.openings.door.price,
    ]
      .map(csvCell)
      .join(';')
  );
  lines.push(
    [
      'opening:window',
      priceCatalog.openings.window.name,
      'Проёмы',
      'шт.',
      priceCatalog.openings.window.price,
    ]
      .map(csvCell)
      .join(';')
  );

  const fPrices = priceCatalog.furniture as Record<FurnitureKind, number>;
  for (const f of FURNITURE_CATALOG) {
    lines.push(
      [
        `furniture:${f.kind}`,
        f.name,
        `Мебель · ${CATEGORY_LABELS[f.category]}`,
        'шт.',
        fPrices[f.kind] ?? 12900,
      ]
        .map(csvCell)
        .join(';')
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function parseCustomPriceList(
  content: string,
  fileName: string
): { prices: Record<string, number>; updatedCount: number } {
  const clean = content.replace(/^\uFEFF/, '').trim();
  const prices: Record<string, number> = {};

  if (fileName.toLowerCase().endsWith('.json') || clean.startsWith('{') || clean.startsWith('[')) {
    const parsed = JSON.parse(clean) as unknown;
    const assignIfValid = (k: string, v: unknown) => {
      const num = typeof v === 'number' ? v : Number(String(v).replace(/\s+/g, '').replace(',', '.'));
      if (k && Number.isFinite(num) && num >= 0) {
        prices[k.trim()] = Math.round(num);
      }
    };

    if (Array.isArray(parsed)) {
      for (const row of parsed) {
        if (row && typeof row === 'object') {
          const r = row as Record<string, unknown>;
          const key = String(r.key || r.id || r.code || r['Код'] || '');
          assignIfValid(key, r.price ?? r['Цена'] ?? r['Цена (руб)']);
        }
      }
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      const mapObj =
        obj.prices && typeof obj.prices === 'object' && !Array.isArray(obj.prices)
          ? (obj.prices as Record<string, unknown>)
          : obj;
      for (const [k, v] of Object.entries(mapObj)) {
        if (v && typeof v === 'object' && 'price' in (v as Record<string, unknown>)) {
          assignIfValid(k, (v as Record<string, unknown>).price);
        } else {
          assignIfValid(k, v);
        }
      }
    }

    return { prices, updatedCount: Object.keys(prices).length };
  }

  // CSV parsing (supports both ';' and ',')
  const rawLines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) return { prices, updatedCount: 0 };

  const header = rawLines[0];
  const sep = (header.match(/;/g)?.length || 0) >= (header.match(/,/g)?.length || 0) ? ';' : ',';

  const splitCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === sep && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  // Lookup map by lowercase product name so users can also match by name
  const nameToKey = new Map<string, string>();
  for (const o of FLOOR_OPTIONS) nameToKey.set(o.label.toLowerCase(), o.key);
  for (const o of WALL_OPTIONS) nameToKey.set(o.label.toLowerCase(), o.key);
  for (const f of FURNITURE_CATALOG) {
    nameToKey.set(f.name.toLowerCase(), `furniture:${f.kind}`);
  }

  for (let i = 0; i < rawLines.length; i++) {
    const cols = splitCsvLine(rawLines[i]);
    if (cols.length < 2) continue;
    // Skip header line if first column looks like header
    if (i === 0 && /^(код|code|id|key)/i.test(cols[0])) continue;

    const code = cols[0];
    const name = cols[1] || '';
    const priceRaw = cols[cols.length - 1];
    const parsedPrice = Number(priceRaw.replace(/[^\d.,]/g, '').replace(',', '.'));
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) continue;

    const matchedKey = code || nameToKey.get(name.toLowerCase()) || '';
    if (matchedKey) {
      prices[matchedKey] = Math.round(parsedPrice);
    }
  }

  return { prices, updatedCount: Object.keys(prices).length };
}
