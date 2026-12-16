import { FloorPlan, FurnitureItem, FurnitureKind, Opening, RoomMeta, Wall } from '../types/planner';
import { normalizeEstimateSettings } from './estimate';

const LEGACY_KIND_REMAP: Record<string, { kind: FurnitureKind; name: string }> = {
  ikea_klippan: { kind: 'hoff_sofa_loft_velvet', name: 'Сохо диван велюр · Hoff' },
  ikea_friheten: { kind: 'hoff_sofa_boston', name: 'Бостон угловой · Hoff' },
  ikea_poang: { kind: 'hoff_chair_oslo', name: 'Осло кресло · Hoff' },
  ikea_strandmon: { kind: 'hoff_chair_berg', name: 'Берг кресло · Hoff' },
  ikea_lack: { kind: 'hoff_table_largo', name: 'Ларго столик · Hoff' },
  ikea_kallax: { kind: 'lemana_shelf_kub4', name: 'Куб стеллаж 4×4 · Lemana Pro' },
  ikea_billy: { kind: 'lemana_shelf_space', name: 'Спейс стеллаж 3×4 · Lemana Pro' },
  ikea_alex_desk: { kind: 'lemana_desk_scandi', name: 'Стол Сканди с тумбой · Lemana Pro' },
  ikea_malm_bed: { kind: 'hoff_bed_monica', name: 'Моника кровать 160 · Hoff' },
  ikea_pax: { kind: 'hoff_wardrobe_oscar', name: 'Оскар шкаф-купе · Hoff' },
  ikea_malm_dresser: { kind: 'hoff_dresser_bruno', name: 'Бруно комод 6 ящ. · Hoff' },
  ikea_hemnes: { kind: 'hoff_dresser_kors', name: 'Корс комод · Hoff' },
  ikea_metod: { kind: 'lemana_kitchen_delinia', name: 'Делиния АйДи 2.4м · Lemana Pro' },
  ikea_ekedalen: { kind: 'hoff_table_toulouse', name: 'Тулуза стол · Hoff' },
  ikea_ingolf: { kind: 'hoff_chair_eiffel', name: 'Эйфель стул · Hoff' },
  ikea_raskog: { kind: 'lemana_cart_kitchen', name: 'Сервировочная тележка · Lemana Pro' },
  ikea_godmorgon: { kind: 'lemana_vanity_sensea', name: 'Сенсеа тумба 80 · Lemana Pro' },
  ikea_enhet: { kind: 'hoff_cabinet_tall_bath', name: 'Пенал Амели · Hoff' },
  ikea_vesken: { kind: 'lemana_shelf_bath_wire', name: 'Стеллаж Sensea 4 полки · Lemana Pro' },
};

function normalizeFurnitureItem(raw: FurnitureItem): FurnitureItem {
  const mapped = LEGACY_KIND_REMAP[String(raw.kind)];
  if (!mapped) return raw;
  return {
    ...raw,
    kind: mapped.kind,
    name: mapped.name,
  };
}

export function normalizeFloorPlan(raw: unknown, fallbackName = 'Загруженный план'): FloorPlan | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<FloorPlan>;
  if (!Array.isArray(p.walls) || !Array.isArray(p.furniture)) return null;

  const defaultWallHeight =
    typeof p.defaultWallHeight === 'number' && Number.isFinite(p.defaultWallHeight) && p.defaultWallHeight > 0
      ? p.defaultWallHeight
      : 2.7;

  const defaultWallThickness =
    typeof p.defaultWallThickness === 'number' &&
    Number.isFinite(p.defaultWallThickness) &&
    p.defaultWallThickness > 0
      ? p.defaultWallThickness
      : 0.16;

  const walls: Wall[] = p.walls
    .filter(
      (w): w is Wall =>
        Boolean(
          w &&
            typeof w === 'object' &&
            typeof w.id === 'string' &&
            w.start &&
            typeof w.start.x === 'number' &&
            typeof w.start.y === 'number' &&
            w.end &&
            typeof w.end.x === 'number' &&
            typeof w.end.y === 'number'
        )
    )
    .map((w) => ({
      ...w,
      thickness:
        typeof w.thickness === 'number' && Number.isFinite(w.thickness) && w.thickness > 0
          ? w.thickness
          : defaultWallThickness,
      height:
        typeof w.height === 'number' && Number.isFinite(w.height) && w.height > 0
          ? w.height
          : defaultWallHeight,
      color: typeof w.color === 'string' && w.color ? w.color : '#F5F3EE',
      material: w.material || 'paint',
    }));

  const openings: Opening[] = Array.isArray(p.openings)
    ? p.openings
        .filter(
          (o): o is Opening =>
            Boolean(
              o &&
                typeof o === 'object' &&
                typeof o.id === 'string' &&
                typeof o.wallId === 'string' &&
                (o.type === 'door' || o.type === 'window')
            )
        )
        .map((o) => ({
          ...o,
          position: typeof o.position === 'number' ? o.position : 0.5,
          width: typeof o.width === 'number' && o.width > 0 ? o.width : o.type === 'door' ? 0.9 : 1.4,
          height: typeof o.height === 'number' && o.height > 0 ? o.height : o.type === 'door' ? 2.1 : 1.4,
          sillHeight: typeof o.sillHeight === 'number' ? o.sillHeight : o.type === 'door' ? 0 : 0.85,
          hinge: o.hinge === 'right' ? 'right' : 'left',
          swing: o.swing === -1 ? -1 : 1,
          color:
            typeof o.color === 'string' && o.color
              ? o.color
              : o.type === 'door'
                ? '#D8CFC2'
                : '#FFFFFF',
        }))
    : [];

  const furniture: FurnitureItem[] = p.furniture
    .filter((f): f is FurnitureItem => Boolean(f && typeof f === 'object' && typeof f.id === 'string'))
    .map(normalizeFurnitureItem);

  const roomsMeta: RoomMeta[] = Array.isArray(p.roomsMeta)
    ? p.roomsMeta
        .filter(
          (m): m is RoomMeta =>
            Boolean(m && typeof m === 'object' && typeof m.id === 'string')
        )
        .map((m) => ({
          ...m,
          name: typeof m.name === 'string' && m.name ? m.name : 'Комната',
          floorMaterial: m.floorMaterial || 'laminate_light',
          floorColor: typeof m.floorColor === 'string' && m.floorColor ? m.floorColor : '#DFC7A7',
          centroid:
            m.centroid && typeof m.centroid.x === 'number' && typeof m.centroid.y === 'number'
              ? m.centroid
              : { x: 0, y: 0 },
        }))
    : [];

  return {
    projectName:
      typeof p.projectName === 'string' && p.projectName.trim()
        ? p.projectName
        : fallbackName,
    defaultWallHeight,
    defaultWallThickness,
    walls,
    openings,
    furniture,
    roomsMeta,
    estimateSettings: p.estimateSettings
      ? normalizeEstimateSettings(p.estimateSettings)
      : undefined,
  };
}
