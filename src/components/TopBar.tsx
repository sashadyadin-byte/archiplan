import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Calculator,
  ChevronDown,
  CircleHelp,
  Download,
  FileDown,
  FilePlus,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Store,
  Undo2,
} from 'lucide-react';
import { PLAN_PRESETS, PlanPresetMeta } from '../data/demoPlan';
import { ViewMode } from '../types/planner';

interface TopBarProps {
  projectName: string;
  onProjectNameChange: (name: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  canUndo: boolean;
  onUndo: () => void;
  onNewPlanClick: () => void;
  onLoadPreset: (presetId: PlanPresetMeta['id']) => void;
  onOpenEstimate: () => void;
  onSaveJson: () => void;
  onLoadJson: (file: File) => void;
  onExportPng: () => void;
  onExportOfflineHtml: () => void;
  isExportingOffline?: boolean;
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
  onLoadPreset,
  onOpenEstimate,
  onSaveJson,
  onLoadJson,
  onExportPng,
  onExportOfflineHtml,
  isExportingOffline = false,
  onOpenMaterialsStore,
  onOpenGuide,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const templatesBtnRef = useRef<HTMLButtonElement | null>(null);
  const exportBtnRef = useRef<HTMLButtonElement | null>(null);

  const [openMenu, setOpenMenu] = useState<'templates' | 'export' | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number }>({
    top: 54,
    right: 16,
  });

  useEffect(() => {
    if (!openMenu) return;
    const close = () => setOpenMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', close);
    };
  }, [openMenu]);

  const toggleMenu = (
    menu: 'templates' | 'export',
    btn: HTMLButtonElement | null,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    if (openMenu === menu) {
      setOpenMenu(null);
      return;
    }
    if (btn) {
      const rect = btn.getBoundingClientRect();
      setMenuPos({
        top: rect.bottom + 6,
        right: Math.max(8, window.innerWidth - rect.right),
      });
    }
    setOpenMenu(menu);
  };

  return (
    <>
      <header className="no-print h-13 shrink-0 bg-white border-b border-slate-200 px-3 lg:px-4 flex items-center justify-between gap-2 lg:gap-4 z-30 overflow-x-auto cad-scroll">
        {/* Left: Brand & Editable Project Name */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-7 h-7 rounded-md bg-[#2563EB] flex items-center justify-center text-white">
              <Layers className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
              АрхиПлан
            </span>
          </div>

          <span
            className="hidden sm:inline text-slate-300 select-none"
            aria-hidden="true"
          >
            /
          </span>

          <input
            type="text"
            value={projectName}
            onChange={(e) => onProjectNameChange(e.target.value)}
            aria-label="Название проекта"
            className="w-28 sm:w-36 xl:w-44 max-w-[200px] truncate rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-medium text-slate-800 hover:border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none transition-colors"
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

        {/* Right: Clean Single-Row Project Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Отменить последнее действие (Ctrl+Z)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Отмена</span>
          </button>

          <button
            type="button"
            onClick={onNewPlanClick}
            title="Создать чистый план или выбрать образец"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 rounded-md border border-slate-200 bg-white hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FilePlus className="w-3.5 h-3.5" />
            <span>Новый план</span>
          </button>

          <button
            ref={templatesBtnRef}
            type="button"
            onClick={(e) => toggleMenu('templates', templatesBtnRef.current, e)}
            aria-expanded={openMenu === 'templates'}
            title="Готовые демо-шаблоны квартир"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              openMenu === 'templates'
                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <LayoutTemplate className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Шаблоны</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={onOpenEstimate}
            title="Открыть смету и расчёт материалов по комнатам"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Смета</span>
          </button>

          <button
            type="button"
            onClick={onOpenMaterialsStore}
            title="Магазин отделочных материалов Lemana Pro"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#15803D] rounded-md border border-[#15803D]/30 bg-[#15803D]/10 hover:bg-[#15803D]/15 transition-colors whitespace-nowrap shrink-0"
          >
            <Store className="w-3.5 h-3.5" />
            <span>Отделка</span>
          </button>

          <button
            ref={exportBtnRef}
            type="button"
            onClick={(e) => toggleMenu('export', exportBtnRef.current, e)}
            aria-expanded={openMenu === 'export'}
            title="Сохранить или загрузить JSON, экспортировать PNG или офлайн-HTML"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              openMenu === 'export'
                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Файл / Экспорт</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            title="Открыть инструкцию пользователя"
            aria-label="Инструкция"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#1D4ED8] rounded-md border border-[#2563EB]/30 bg-[#EFF6FF] hover:bg-[#DBEAFE] transition-colors whitespace-nowrap shrink-0"
          >
            <CircleHelp className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Инструкция</span>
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
        </div>
      </header>

      {/* Dropdown: Готовые шаблоны квартир */}
      {openMenu === 'templates' && (
        <div
          style={{ top: menuPos.top, right: menuPos.right }}
          onClick={(e) => e.stopPropagation()}
          className="no-print fixed z-50 w-72 rounded-xl border border-slate-200 bg-white shadow-xl p-1.5"
        >
          <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 border-b border-slate-100 mb-1">
            Готовые демо-шаблоны с мебелью
          </div>
          {PLAN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onLoadPreset(preset.id);
              }}
              className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#EFF6FF] transition-colors group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 group-hover:text-[#1D4ED8]">
                  {preset.title}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                {preset.subtitle}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Dropdown: Файл / Экспорт */}
      {openMenu === 'export' && (
        <div
          style={{ top: menuPos.top, right: menuPos.right }}
          onClick={(e) => e.stopPropagation()}
          className="no-print fixed z-50 w-60 rounded-xl border border-slate-200 bg-white shadow-xl p-1.5"
        >
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onSaveJson();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Сохранить в JSON</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              fileInputRef.current?.click();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
            <span>Загрузить из JSON</span>
          </button>

          <div className="my-1 border-t border-slate-100" />

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onExportPng();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <ImageIcon className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Экспорт в PNG</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onExportOfflineHtml();
            }}
            disabled={isExportingOffline}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 rounded-lg transition-colors"
          >
            <FileDown className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>
              {isExportingOffline ? 'Сборка офлайн-HTML...' : 'Скачать офлайн-HTML'}
            </span>
          </button>
        </div>
      )}
    </>
  );
};
