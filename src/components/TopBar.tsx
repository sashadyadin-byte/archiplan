import React, { useRef } from 'react';
import {
  Box,
  CircleHelp,
  Download,
  FileDown,
  FilePlus,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Share2,
  Store,
  Undo2,
} from 'lucide-react';
import { ViewMode } from '../types/planner';

interface TopBarProps {
  projectName: string;
  onProjectNameChange: (name: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  canUndo: boolean;
  onUndo: () => void;
  onNewPlanClick: () => void;
  onSaveJson: () => void;
  onLoadJson: (file: File) => void;
  onExportPng: () => void;
  onExportOfflineHtml: () => void;
  isExportingOffline?: boolean;
  onShareLink: () => void;
  isSharingLink?: boolean;
  onOpenMaterialsStore: () => void;
  onOpenGuide: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  projectName,
  onProjectNameChange,
  viewMode,
  onViewModeChange,
  canUndo,
  onUndo,
  onNewPlanClick,
  onSaveJson,
  onLoadJson,
  onExportPng,
  onExportOfflineHtml,
  isExportingOffline = false,
  onShareLink,
  isSharingLink = false,
  onOpenMaterialsStore,
  onOpenGuide,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <header className="h-13 shrink-0 bg-white border-b border-slate-200 px-3 lg:px-4 flex items-center justify-between gap-2 lg:gap-4 z-30 overflow-x-auto cad-scroll">
      {/* Left: Brand & Editable Project Name */}
      <div className="flex items-center gap-2 lg:gap-3 min-w-0 shrink-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-md bg-[#2563EB] flex items-center justify-center text-white">
            <Layers className="w-4 h-4" />
          </div>
          <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
            АрхиПлан
          </span>
        </div>

        <span className="hidden sm:inline text-slate-300 select-none" aria-hidden="true">
          /
        </span>

        <input
          type="text"
          value={projectName}
          onChange={(e) => onProjectNameChange(e.target.value)}
          aria-label="Название проекта"
          className="w-32 sm:w-40 lg:w-52 max-w-[240px] truncate rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-medium text-slate-800 hover:border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none transition-colors"
        />
      </div>

      {/* Center: 2D / 3D Mode Switcher */}
      <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 border border-slate-200/80 shrink-0">
        <button
          type="button"
          onClick={() => onViewModeChange('2d')}
          className={`flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
            viewMode === '2d'
              ? 'bg-white text-[#2563EB] shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>2D План</span>
        </button>
        <button
          type="button"
          onClick={() => onViewModeChange('3d')}
          className={`flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
            viewMode === '3d'
              ? 'bg-white text-[#2563EB] shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Box className="w-3.5 h-3.5" />
          <span>3D Вид</span>
        </button>
      </div>

      {/* Right: Project Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Отменить последнее действие (Ctrl+Z)"
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span>Отмена</span>
        </button>

        <button
          type="button"
          onClick={onNewPlanClick}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 rounded-md border border-slate-200 bg-white hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus className="w-3.5 h-3.5" />
          <span>Новый план</span>
        </button>

        <button
          type="button"
          onClick={onSaveJson}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 rounded-md border border-slate-200 bg-white hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Сохранить в JSON</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 rounded-md border border-slate-200 bg-white hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Загрузить из JSON</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onLoadJson(file);
            e.target.value = '';
          }}
        />

        <button
          type="button"
          onClick={onShareLink}
          disabled={isSharingLink}
          title="Сформировать и скопировать ссылку с текущим планом"
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] rounded-md border border-[#2563EB]/30 bg-[#2563EB]/8 hover:bg-[#2563EB]/15 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{isSharingLink ? 'Создание...' : 'Поделиться ссылкой'}</span>
        </button>

        <button
          type="button"
          onClick={onExportPng}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>Экспорт в PNG</span>
        </button>

        <button
          type="button"
          onClick={onExportOfflineHtml}
          disabled={isExportingOffline}
          title="Скачать единый самодостаточный HTML-файл с текущим планом для работы без интернета"
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-800 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <FileDown className="w-3.5 h-3.5 text-[#2563EB]" />
          <span>{isExportingOffline ? 'Сборка...' : 'Скачать офлайн-HTML'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenMaterialsStore}
          title="Магазин отделочных материалов Lemana Pro (обои, панели, плитка, линолеум, ковролин)"
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#15803D] rounded-md border border-[#15803D]/30 bg-[#15803D]/10 hover:bg-[#15803D]/15 transition-colors whitespace-nowrap shrink-0"
        >
          <Store className="w-3.5 h-3.5" />
          <span>Отделка</span>
        </button>

        <button
          type="button"
          onClick={onOpenGuide}
          title="Открыть инструкцию пользователя"
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 rounded-md border border-slate-200 bg-white hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <CircleHelp className="w-3.5 h-3.5 text-[#2563EB]" />
          <span>Инструкция</span>
        </button>
      </div>
    </header>
  );
};
