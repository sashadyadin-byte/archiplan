export type ViewMode = '2d' | '3d';

export type ToolType = 'select' | 'wall' | 'room' | 'door' | 'window';

export type Camera3DMode = 'orbit' | 'top' | 'walk';

export type FurnitureCategory = 'living' | 'bedroom' | 'kitchen' | 'bathroom';

export type FloorMaterialType =
  | 'laminate_light'
  | 'parquet_oak'
  | 'linoleum'
  | 'tile_light'
  | 'tile_dark'
  | 'concrete'
  | 'carpet_beige';

export type WallMaterialType =
  | 'paint'
  | 'wallpaper_plain'
  | 'wallpaper_stripe'
  | 'wallpaper_botanical'
  | 'wall_panel_wood'
  | 'wall_panel_mdf'
  | 'wall_tile'
  | 'brick'
  | 'plaster';

export interface Point2D {
  x: number; // meters
  y: number; // meters
}

export interface Wall {
  id: string;
  start: Point2D;
  end: Point2D;
  thickness: number; // meters (default 0.16)
  height: number; // meters (default 2.7)
  color: string; // hex color
  material?: WallMaterialType;
  materialId?: string;
}

export interface Opening {
  id: string;
  wallId: string;
  type: 'door' | 'window';
  position: number; // 0..1 normalized position along wall from start to end
  width: number; // meters
  height: number; // meters
  sillHeight: number; // meters from floor (0 for doors, ~0.9 for windows)
  hinge: 'left' | 'right'; // for doors: hinge side when looking from start->end
  swing: 1 | -1; // for doors: swing side (+1 or -1 normal)
  color: string;
}

export type FurnitureKind =
  | 'sofa_3'
  | 'sofa_corner'
  | 'armchair'
  | 'coffee_table'
  | 'tv_stand'
  | 'bookshelf'
  | 'rug'
  | 'bed_double'
  | 'bed_single'
  | 'wardrobe'
  | 'nightstand'
  | 'dresser'
  | 'kitchen_counter'
  | 'fridge'
  | 'stove'
  | 'dining_table'
  | 'chair'
  | 'bar_counter'
  | 'bathtub'
  | 'shower'
  | 'toilet'
  | 'sink_vanity'
  | 'washer'
  // Hoff — Гостиная
  | 'hoff_sofa_monreal'
  | 'hoff_sofa_boston'
  | 'hoff_sofa_amsterdam'
  | 'hoff_sofa_loft_velvet'
  | 'hoff_sofa_piter_u'
  | 'hoff_wall_olivia'
  | 'hoff_tv_vienna'
  | 'hoff_table_largo'
  | 'hoff_table_round_milan'
  | 'hoff_chair_oslo'
  | 'hoff_chair_berg'
  | 'hoff_pouf_velvet'
  | 'hoff_console_hall'
  // Hoff — Спальня
  | 'hoff_bed_monica'
  | 'hoff_bed_ameli_180'
  | 'hoff_bed_nord_90'
  | 'hoff_wardrobe_oscar'
  | 'hoff_wardrobe_bremen'
  | 'hoff_dresser_kors'
  | 'hoff_dresser_bruno'
  | 'hoff_nightstand_lotta'
  | 'hoff_vanity_table_marta'
  // Hoff — Кухня
  | 'hoff_kitchen_loft'
  | 'hoff_kitchen_provence'
  | 'hoff_table_toulouse'
  | 'hoff_table_round_rim'
  | 'hoff_table_compact'
  | 'hoff_chair_eiffel'
  | 'hoff_chair_velvet'
  | 'hoff_barstool_loft'
  // Hoff — Санузел
  | 'hoff_vanity_ameli'
  | 'hoff_vanity_compact_60'
  | 'hoff_cabinet_tall_bath'
  | 'hoff_basket_laundry'
  | 'hoff_mirror_led'
  | 'hoff_bench_bath'
  // Lemana Pro — Гостиная и кабинет
  | 'lemana_shelf_space'
  | 'lemana_shelf_kub'
  | 'lemana_shelf_kub4'
  | 'lemana_rack_loft'
  | 'lemana_desk_loft'
  | 'lemana_desk_scandi'
  | 'lemana_tv_nord'
  | 'lemana_rug_scandi'
  | 'lemana_rug_round'
  | 'lemana_hall_bench'
  // Lemana Pro — Спальня и хранение
  | 'lemana_wardrobe_larvik'
  | 'lemana_wardrobe_luxe_2d'
  | 'lemana_system_larvij'
  | 'lemana_dresser_oak'
  | 'lemana_nightstand_oak'
  | 'lemana_desk_compact'
  | 'lemana_mirror_floor'
  // Lemana Pro — Кухня
  | 'lemana_kitchen_delinia'
  | 'lemana_kitchen_delinia_300'
  | 'lemana_kitchen_sophia'
  | 'lemana_island_delinia'
  | 'lemana_bar_delinia'
  | 'lemana_cart_kitchen'
  | 'lemana_pantry_delinia'
  | 'lemana_fridge_builtin'
  // Lemana Pro — Санузел
  | 'lemana_vanity_sensea'
  | 'lemana_vanity_sensea_100'
  | 'lemana_mirror_sensea'
  | 'lemana_shelf_bath_wire'
  | 'lemana_shower_sensea'
  | 'lemana_shower_walkin'
  | 'lemana_toilet_sensea'
  | 'lemana_bath_sensea'
  | 'lemana_bath_sensea_150';

export interface FurnitureItem {
  id: string;
  kind: FurnitureKind;
  name: string;
  category: FurnitureCategory;
  x: number; // center x in meters
  y: number; // center y in meters
  width: number; // local X width in meters
  depth: number; // local Y depth in meters
  height: number; // vertical Z height in meters
  rotation: number; // degrees
  color: string;
  accentColor?: string;
}

export interface RoomMeta {
  id: string;
  name: string;
  floorMaterial: FloorMaterialType;
  floorColor: string;
  floorMaterialId?: string;
  wallMaterial?: WallMaterialType;
  wallColor?: string;
  wallMaterialId?: string;
  centroid: Point2D; // used to match polygon rooms across wall edits
}

export interface DetectedRoom {
  id: string;
  name: string;
  polygon: Point2D[];
  area: number; // m²
  centroid: Point2D;
  floorMaterial: FloorMaterialType;
  floorColor: string;
  floorMaterialId?: string;
  wallMaterial?: WallMaterialType;
  wallColor?: string;
  wallMaterialId?: string;
}

export interface EstimateRowOverride {
  unitPrice?: number;
  wastePercent?: number;
}

export interface EstimateSettings {
  floorWastePercent: number;
  wallWastePercent: number;
  overrides: Record<string, EstimateRowOverride>;
}

export interface FloorPlan {
  projectName: string;
  defaultWallHeight: number; // meters
  defaultWallThickness: number; // meters
  walls: Wall[];
  openings: Opening[];
  furniture: FurnitureItem[];
  roomsMeta: RoomMeta[];
  estimateSettings?: EstimateSettings;
}

export type SelectionTarget =
  | { type: 'wall'; id: string }
  | { type: 'opening'; id: string }
  | { type: 'furniture'; id: string }
  | { type: 'room'; id: string }
  | null;

export interface FurnitureTemplate {
  kind: FurnitureKind;
  name: string;
  category: FurnitureCategory;
  width: number;
  depth: number;
  height: number;
  color: string;
  accentColor: string;
  brand?: 'hoff' | 'lemana';
}

export type MaterialSurface = 'wall' | 'floor';

export interface FinishingMaterial {
  id: string;
  name: string;
  brand: 'Lemana Pro';
  surface: MaterialSurface;
  category: string;
  textureType: WallMaterialType | FloorMaterialType;
  color: string;
  accentColor: string;
  roughness: number;
  specs: string;
  priceLabel: string;
}
