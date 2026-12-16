import React from 'react';
import { Magnet } from 'lucide-react';
import { Camera3DMode, ToolType, ViewMode } from '../types/planner';

interface StatusBarProps {
  totalArea: number;
  roomCount: number;
  zoomPercent: number;
  snapEnabled: boolean;
  onToggleSnap: () => void;
  viewMode: ViewMode;
  tool: ToolType;
  camera3DMode: Camera3DMode;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  totalArea,
  roomCount,
  zoomPercent,
  snapEnabled,
  onToggleSnap,
  viewMode,
  tool,
  camera3DMode,
}) => {
  const getHint = () => {
    if (viewMode === '3d') {
      if (camera3DMode === 'walk') {
        return 'WASD / Стрелки или джойстик — ходьба · Перетаскивание одним пальцем / ЛКМ — обзор';
      }
      return '1 палец / ЛКМ — вращение · 2 пальца / колесо — масштаб и сдвиг · Тап по объекту — свойства';
    }

    switch (tool) {
      case 'wall':
        return 'Касанием или протягиванием рисуйте стены · 2 пальца — масштаб/сдвиг';
      case 'room':
        return 'Потяните пальцем или мышью для комнаты · Нажмите для комнаты 4×3 м';
      case 'door':
        return 'Проведите по стене и отпустите, чтобы установить дверь';
      case 'window':
        return 'Проведите по стене и отпустите, чтобы установить окно';
      default:
        return '2 пальца — масштаб и сдвиг · Колёсико — зум · Тап по размеру стены — точный ввод';
    }
  };

  return (
    <footer className="no-print h-9 shrink-0 bg-white border-t border-slate-200 px-4 flex items-center justify-between gap-4 text-xs text-slate-600">
      <div className="flex items-center gap-3 shrink-0">
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <span>Общая площадь:</span>
          <strong className="font-mono-num text-slate-900">
            {totalArea.toFixed(2)} м²
          </strong>
        </span>
        <span className="text-slate-300" aria-hidden="true">
          ·
        </span>
        <span className="whitespace-nowrap">
          Комнат: <strong className="font-mono-num text-slate-800">{roomCount}</strong>
        </span>
        {viewMode === '2d' && (
          <>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-num whitespace-nowrap">
              Масштаб: {zoomPercent}%
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={onToggleSnap}
              className={`flex items-center gap-1 px-2 py-0.5 rounded transition-colors whitespace-nowrap ${
                snapEnabled
                  ? 'text-[#1D4ED8] bg-blue-50 font-medium'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
              title="Включить или отключить привязку к сетке 10 см"
            >
              <Magnet className="w-3 h-3" />
              <span>Привязка 10 см: {snapEnabled ? 'Вкл' : 'Выкл'}</span>
            </button>
          </>
        )}
      </div>

      <div className="truncate text-slate-500 text-right">{getHint()}</div>
    </footer>
  );
};
