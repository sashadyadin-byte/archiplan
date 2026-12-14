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
  | 'ikea_kallax'
  | 'ikea_billy'
  | 'ikea_poang'
  | 'ikea_klippan'
  | 'ikea_friheten'
  | 'ikea_lack'
  | 'ikea_strandmon'
  | 'ikea_malm_bed'
  | 'ikea_malm_dresser'
  | 'ikea_hemnes'
  | 'ikea_pax'
  | 'ikea_alex_desk'
  | 'ikea_metod'
  | 'ikea_ekedalen'
  | 'ikea_ingolf'
  | 'ikea_raskog'
  | 'ikea_godmorgon'
  | 'ikea_enhet'
  | 'ikea_vesken'
  | 'hoff_sofa_monreal'
  | 'hoff_sofa_boston'
  | 'hoff_wall_olivia'
  | 'hoff_table_largo'
  | 'hoff_chair_oslo'
  | 'hoff_bed_monica'
  | 'hoff_wardrobe_oscar'
  | 'hoff_dresser_kors'
  | 'hoff_nightstand_lotta'
  | 'hoff_kitchen_loft'
  | 'hoff_table_toulouse'
  | 'hoff_chair_eiffel'
  | 'hoff_vanity_ameli'
  | 'lemana_shelf_space'
  | 'lemana_shelf_kub'
  | 'lemana_desk_loft'
  | 'lemana_wardrobe_larvik'
  | 'lemana_system_larvij'
  | 'lemana_kitchen_delinia'
  | 'lemana_kitchen_sophia'
  | 'lemana_island_delinia'
  | 'lemana_vanity_sensea'
  | 'lemana_mirror_sensea'
  | 'lemana_shower_sensea'
  | 'lemana_toilet_sensea'
  | 'lemana_bath_sensea';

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
}

export interface FloorPlan {
  projectName: string;
  defaultWallHeight: number; // meters
  defaultWallThickness: number; // meters
  walls: Wall[];
  openings: Opening[];
  furniture: FurnitureItem[];
  roomsMeta: RoomMeta[];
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
  brand?: 'ikea' | 'hoff' | 'lemana';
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
