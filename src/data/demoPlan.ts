import { FloorPlan } from '../types/planner';

/**
 * Образец планировки на основе обмерного чертежа:
 * МО, г. Домодедово, ул. Корнеева, д. 44 (1-комн., 9-эт. панель 1995 г.)
 * Высота потолков: 2.70 м
 * Помещения:
 * - Комната: 3.20 × 5.40 м (17.28 м²)
 * - Кухня: 2.90 × 2.65 м (7.68 м²)
 * - Прихожая: 1.27 × 2.75 м (3.30–3.49 м²)
 * - Ванна: 1.63 × 1.65 м (2.69 м²)
 * - Туалет: 1.23 × 1.10 м (~1.17–1.35 м²) + Сантехкороб 400 мм
 * - Лоджия: 3.10 × 1.05 м (3.26 м²)
 */
export function createDemoPlan(): FloorPlan {
  return {
    projectName: 'ул. Корнеева, д. 44 (1-комн.)',
    defaultWallHeight: 2.7,
    defaultWallThickness: 0.16,
    walls: [
      // Лоджия (3.10 × 1.05 м)
      {
        id: 'w_loggia_top',
        start: { x: -3.05, y: -3.25 },
        end: { x: 0.05, y: -3.25 },
        thickness: 0.18,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_loggia_right',
        start: { x: 0.05, y: -3.25 },
        end: { x: 0.05, y: -2.2 },
        thickness: 0.18,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_loggia_left',
        start: { x: -3.05, y: -2.2 },
        end: { x: -3.05, y: -3.25 },
        thickness: 0.24,
        height: 2.7,
        color: '#F5F3EE',
      },

      // Несущая стена между Комнатой и Лоджией (y = -2.20)
      {
        id: 'w_room_loggia',
        start: { x: -3.05, y: -2.2 },
        end: { x: 0.05, y: -2.2 },
        thickness: 0.24,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_room_top_gap',
        start: { x: 0.05, y: -2.2 },
        end: { x: 0.15, y: -2.2 },
        thickness: 0.24,
        height: 2.7,
        color: '#F5F3EE',
      },

      // Внешние несущие ж/б панели основного контура
      {
        id: 'w_kitchen_top',
        start: { x: 0.15, y: -2.2 },
        end: { x: 3.05, y: -2.2 },
        thickness: 0.24,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_kitchen_right',
        start: { x: 3.05, y: -2.2 },
        end: { x: 3.05, y: 0.45 },
        thickness: 0.24,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_shaft_right',
        start: { x: 3.05, y: 0.45 },
        end: { x: 3.05, y: 1.55 },
        thickness: 0.24,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_bath_right',
        start: { x: 3.05, y: 1.55 },
        end: { x: 3.05, y: 3.2 },
        thickness: 0.24,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_bottom_bath',
        start: { x: 3.05, y: 3.2 },
        end: { x: 1.42, y: 3.2 },
        thickness: 0.24,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_bottom_hall',
        start: { x: 0.15, y: 3.2 },
        end: { x: 1.42, y: 3.2 },
        thickness: 0.24,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_bottom_room',
        start: { x: 0.15, y: 3.2 },
        end: { x: -3.05, y: 3.2 },
        thickness: 0.24,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_left_room',
        start: { x: -3.05, y: 3.2 },
        end: { x: -3.05, y: -2.2 },
        thickness: 0.24,
        height: 2.7,
        color: '#F5F3EE',
      },

      // Центральная несущая панель (между Комнатой и Кухней / Прихожей)
      {
        id: 'w_mid_kitchen',
        start: { x: 0.15, y: -2.2 },
        end: { x: 0.15, y: 0.45 },
        thickness: 0.16,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_mid_hall',
        start: { x: 0.15, y: 0.45 },
        end: { x: 0.15, y: 3.2 },
        thickness: 0.16,
        height: 2.7,
        color: '#F5F3EE',
      },

      // Перегородки сантехкабины (70–80 мм) и сантехкороб (400 мм)
      {
        id: 'w_kitchen_hall',
        start: { x: 0.15, y: 0.45 },
        end: { x: 1.42, y: 0.45 },
        thickness: 0.08,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_kitchen_toilet',
        start: { x: 1.42, y: 0.45 },
        end: { x: 2.65, y: 0.45 },
        thickness: 0.08,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_kitchen_shaft',
        start: { x: 2.65, y: 0.45 },
        end: { x: 3.05, y: 0.45 },
        thickness: 0.08,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_hall_toilet',
        start: { x: 1.42, y: 0.45 },
        end: { x: 1.42, y: 1.55 },
        thickness: 0.08,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_hall_bath',
        start: { x: 1.42, y: 1.55 },
        end: { x: 1.42, y: 3.2 },
        thickness: 0.08,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_toilet_bath',
        start: { x: 1.42, y: 1.55 },
        end: { x: 2.65, y: 1.55 },
        thickness: 0.08,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_shaft_bottom',
        start: { x: 2.65, y: 1.55 },
        end: { x: 3.05, y: 1.55 },
        thickness: 0.08,
        height: 2.7,
        color: '#F5F3EE',
      },
      {
        id: 'w_shaft_left',
        start: { x: 2.65, y: 0.45 },
        end: { x: 2.65, y: 1.55 },
        thickness: 0.08,
        height: 2.7,
        color: '#F5F3EE',
      },
    ],
    openings: [
      // Остекление лоджии
      {
        id: 'op_loggia_glazing',
        wallId: 'w_loggia_top',
        type: 'window',
        position: 0.5,
        width: 2.7,
        height: 1.55,
        sillHeight: 0.95,
        hinge: 'left',
        swing: 1,
        color: '#FFFFFF',
      },
      // Балконный блок: окно + балконная дверь
      {
        id: 'op_room_balcony_win',
        wallId: 'w_room_loggia',
        type: 'window',
        position: 0.36,
        width: 1.45,
        height: 1.45,
        sillHeight: 0.85,
        hinge: 'left',
        swing: 1,
        color: '#FFFFFF',
      },
      {
        id: 'op_room_balcony_door',
        wallId: 'w_room_loggia',
        type: 'door',
        position: 0.75,
        width: 0.72,
        height: 2.15,
        sillHeight: 0,
        hinge: 'right',
        swing: 1,
        color: '#FFFFFF',
      },
      // Окно на кухне
      {
        id: 'op_kitchen_win',
        wallId: 'w_kitchen_top',
        type: 'window',
        position: 0.5,
        width: 1.5,
        height: 1.45,
        sillHeight: 0.85,
        hinge: 'left',
        swing: 1,
        color: '#FFFFFF',
      },
      // Входная дверь (открывается наружу, петли слева)
      {
        id: 'op_entry_door',
        wallId: 'w_bottom_hall',
        type: 'door',
        position: 0.5,
        width: 0.9,
        height: 2.1,
        sillHeight: 0,
        hinge: 'left',
        swing: 1,
        color: '#6B4F3B',
      },
      // Дверь в Комнату (посередине левой стены прихожей, открывается внутрь комнаты)
      {
        id: 'op_room_door',
        wallId: 'w_mid_hall',
        type: 'door',
        position: 0.5,
        width: 0.9,
        height: 2.1,
        sillHeight: 0,
        hinge: 'right',
        swing: 1,
        color: '#D8CFC2',
      },
      // Дверь на Кухню (открывается внутрь кухни)
      {
        id: 'op_kitchen_door',
        wallId: 'w_kitchen_hall',
        type: 'door',
        position: 0.5,
        width: 0.8,
        height: 2.1,
        sillHeight: 0,
        hinge: 'left',
        swing: -1,
        color: '#D8CFC2',
      },
      // Дверь в Туалет (открывается наружу в прихожую)
      {
        id: 'op_toilet_door',
        wallId: 'w_hall_toilet',
        type: 'door',
        position: 0.5,
        width: 0.65,
        height: 2.05,
        sillHeight: 0,
        hinge: 'left',
        swing: 1,
        color: '#D8CFC2',
      },
      // Дверь в Ванну (открывается наружу в прихожую)
      {
        id: 'op_bath_door',
        wallId: 'w_hall_bath',
        type: 'door',
        position: 0.48,
        width: 0.7,
        height: 2.05,
        sillHeight: 0,
        hinge: 'left',
        swing: 1,
        color: '#D8CFC2',
      },
    ],
    furniture: [],
    roomsMeta: [
      {
        id: 'room_loggia',
        name: 'Лоджия',
        floorMaterial: 'tile_light',
        floorColor: '#E5E7EB',
        centroid: { x: -1.5, y: -2.725 },
      },
      {
        id: 'room_main',
        name: 'Комната',
        floorMaterial: 'parquet_oak',
        floorColor: '#C8A377',
        centroid: { x: -1.45, y: 0.5 },
      },
      {
        id: 'room_kitchen',
        name: 'Кухня',
        floorMaterial: 'tile_light',
        floorColor: '#ECEEF2',
        centroid: { x: 1.6, y: -0.875 },
      },
      {
        id: 'room_hall',
        name: 'Прихожая',
        floorMaterial: 'laminate_light',
        floorColor: '#DFC7A7',
        centroid: { x: 0.785, y: 1.825 },
      },
      {
        id: 'room_toilet',
        name: 'Туалет',
        floorMaterial: 'tile_dark',
        floorColor: '#CBD5E1',
        centroid: { x: 2.035, y: 1.0 },
      },
      {
        id: 'room_shaft',
        name: 'Сантехкороб',
        floorMaterial: 'concrete',
        floorColor: '#64748B',
        centroid: { x: 2.85, y: 1.0 },
      },
      {
        id: 'room_bath',
        name: 'Ванна',
        floorMaterial: 'tile_light',
        floorColor: '#E2E8F0',
        centroid: { x: 2.235, y: 2.375 },
      },
    ],
  };
}

export function createEmptyPlan(): FloorPlan {
  return {
    projectName: 'Новый проект',
    defaultWallHeight: 2.7,
    defaultWallThickness: 0.16,
    walls: [],
    openings: [],
    furniture: [],
    roomsMeta: [],
  };
}
