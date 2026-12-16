import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  DetectedRoom,
  EstimateSettings,
  FloorPlan,
} from '../types/planner';
import {
  buildEstimateCsv,
  buildPriceTemplateCsv,
  calculateEstimate,
  DEFAULT_ESTIMATE_SETTINGS,
  findFinishOption,
  FinishOption,
  formatRub,
  getFloorFinishOptions,
  getWallFinishOptions,
  normalizeEstimateSettings,
  parseCustomPriceList,
} from '../utils/estimate';

interface EstimateModalProps {
  isOpen: boolean;
  plan: FloorPlan;
  rooms: DetectedRoom[];
  onClose: () => void;
  onUpdateEstimateSettings: (next: EstimateSettings) => void;
  onApplyRoomFloorOption: (roomId: string, option: FinishOption) => void;
  onApplyRoomWallOption: (roomId: string, option: FinishOption) => void;
  onNotify: (message: string) => void;
}

type EstimateTab = 'rooms' | 'spec';

export const EstimateModal: React.FC<EstimateModalProps> = ({
  isOpen,
  plan,
  rooms,
  onClose,
  onUpdateEstimateSettings,
  onApplyRoomFloorOption,
  onApplyRoomWallOption,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<EstimateTab>('rooms');
  const [specSearch, setSpecSearch] = useState('');
  const [specFilter, setSpecFilter] = useState<
    'all' | 'floor' | 'wall' | 'opening' | 'furniture'
  >('all');
  const priceFileInputRef = useRef<HTMLInputElement | null>(null);

  const floorOptions = useMemo(() => getFloorFinishOptions(), []);
  const wallOptions = useMemo(() => getWallFinishOptions(), []);
  const settings = useMemo(
    () => normalizeEstimateSettings(plan.estimateSettings),
    [plan.estimateSettings]
  );
  const estimate = useMemo(
    () => calculateEstimate(plan, rooms),
    [plan, rooms]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filteredSpecRows = useMemo(() => {
    const q = specSearch.trim().toLowerCase();
    return estimate.specRows.filter((row) => {
      if (specFilter !== 'all' && row.section !== specFilter) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.storeOrCategory.toLowerCase().includes(q) ||
        row.sectionLabel.toLowerCase().includes(q)
      );
    });
  }, [estimate.specRows, specFilter, specSearch]);

  if (!isOpen) return null;

  const hasOverrides =
    Object.keys(settings.overrides).length > 0 ||
    settings.floorWastePercent !== DEFAULT_ESTIMATE_SETTINGS.floorWastePercent ||
    settings.wallWastePercent !== DEFAULT_ESTIMATE_SETTINGS.wallWastePercent;

  const updateRowOverride = (
    key: string,
    patch: { unitPrice?: number; wastePercent?: number }
  ) => {
    const prevRow = settings.overrides[key] || {};
    const nextRow = { ...prevRow, ...patch };
    onUpdateEstimateSettings({
      ...settings,
      overrides: {
        ...settings.overrides,
        [key]: nextRow,
      },
    });
  };

  const handleGlobalWasteChange = (
    kind: 'floor' | 'wall',
    value: number
  ) => {
    const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
    const nextOverrides = { ...settings.overrides };
    // Clear per-room waste overrides for this type so global setting applies immediately
    const prefix = kind === 'floor' ? 'room_floor:' : 'room_wall:';
    for (const k of Object.keys(nextOverrides)) {
      if (k.startsWith(prefix) && nextOverrides[k]?.wastePercent !== undefined) {
        const { wastePercent: _removed, ...rest } = nextOverrides[k];
        if (Object.keys(rest).length === 0) {
          delete nextOverrides[k];
        } else {
          nextOverrides[k] = rest;
        }
      }
    }
    onUpdateEstimateSettings({
      ...settings,
      floorWastePercent: kind === 'floor' ? clamped : settings.floorWastePercent,
      wallWastePercent: kind === 'wall' ? clamped : settings.wallWastePercent,
      overrides: nextOverrides,
    });
  };

  const handleResetPrices = () => {
    onUpdateEstimateSettings({
      floorWastePercent: DEFAULT_ESTIMATE_SETTINGS.floorWastePercent,
      wallWastePercent: DEFAULT_ESTIMATE_SETTINGS.wallWastePercent,
      overrides: {},
    });
    onNotify('Сброшено к базовому прайсу каталога');
  };

  const handleDownloadTemplateCsv = () => {
    const csv = buildPriceTemplateCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'archplan_price_template.csv';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    onNotify('Шаблон прайса (CSV) скачан');
  };

  const handleUploadCustomPrice = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const { prices, updatedCount } = parseCustomPriceList(
          String(reader.result || ''),
          file.name
        );
        if (updatedCount === 0) {
          onNotify('В файле не найдены распознанные позиции и цены');
          return;
        }
        const nextOverrides = { ...settings.overrides };
        for (const [k, price] of Object.entries(prices)) {
          nextOverrides[k] = { ...nextOverrides[k], unitPrice: price };
        }
        onUpdateEstimateSettings({
          ...settings,
          overrides: nextOverrides,
        });
        onNotify(`Прайс загружен: обновлено позиций — ${updatedCount}`);
      } catch {
        onNotify('Не удалось прочитать файл прайса (JSON/CSV)');
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleExportEstimateCsv = () => {
    const csv = buildEstimateCsv(plan.projectName || 'АрхиПлан', estimate);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = (plan.projectName || 'АрхиПлан')
      .trim()
      .replace(/[^\p{L}\p{N}_-]+/gu, '_');
    a.download = `${safeName || 'АрхиПлан'}_смета.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    onNotify('Смета экспортирована в CSV (UTF-8 BOM)');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="print-estimate-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="estimate-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="print-estimate-card w-full max-w-6xl max-h-[92vh] rounded-xl border border-slate-200 bg-white shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="no-print w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="estimate-modal-title"
                className="text-base font-bold text-slate-900 truncate"
              >
                Смета и расчёт материалов
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
                <span className="truncate font-medium text-slate-700">
                  {plan.projectName}
                </span>
                <span aria-hidden="true">·</span>
                <span>Помещений: {rooms.length}</span>
                <span aria-hidden="true">·</span>
                <span>Позиций мебели: {estimate.furnitureCount}</span>
              </div>
            </div>
          </div>

          <div className="no-print flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportEstimateCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803D]" />
              <span className="hidden sm:inline">Экспорт сметы в CSV</span>
              <span className="sm:hidden">CSV</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Печать / PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть смету"
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-slate-200 bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200 shrink-0">
          <div className="px-5 py-3">
            <div className="text-[11px] font-medium text-slate-500">
              Пол (чистая / с запасом)
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-sm font-mono-num font-bold text-slate-900">
                {estimate.totalFloorAreaNet.toFixed(2)} м²
              </span>
              <span className="text-xs font-mono-num text-slate-500">
                → {estimate.totalFloorAreaWithWaste.toFixed(2)} м²
              </span>
            </div>
            <div className="mt-0.5 text-xs font-mono-num font-semibold text-slate-700">
              {formatRub(estimate.floorTotalCost)}
            </div>
          </div>

          <div className="px-5 py-3">
            <div className="text-[11px] font-medium text-slate-500">
              Стены (за вычетом проёмов)
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-sm font-mono-num font-bold text-slate-900">
                {estimate.totalWallAreaNet.toFixed(2)} м²
              </span>
              <span className="text-xs font-mono-num text-slate-500">
                → {estimate.totalWallAreaWithWaste.toFixed(2)} м²
              </span>
            </div>
            <div className="mt-0.5 text-xs font-mono-num font-semibold text-slate-700">
              {formatRub(estimate.wallTotalCost)}
            </div>
          </div>

          <div className="px-5 py-3">
            <div className="text-[11px] font-medium text-slate-500">
              Мебель ({estimate.furnitureCount}) и проёмы ({estimate.openingsCount})
            </div>
            <div className="mt-0.5 text-sm font-mono-num font-bold text-slate-900">
              {formatRub(estimate.furnitureTotalCost + estimate.openingsTotalCost)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 font-mono-num">
              Мебель: {formatRub(estimate.furnitureTotalCost)} · Проёмы:{' '}
              {formatRub(estimate.openingsTotalCost)}
            </div>
          </div>

          <div className="px-5 py-3 bg-[#F8FAFF]">
            <div className="text-[11px] font-semibold text-[#2563EB]">
              Итоговая стоимость проекта
            </div>
            <div className="mt-0.5 text-xl font-mono-num font-bold text-slate-900">
              {formatRub(estimate.grandTotalCost)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Автоматический пересчёт в реальном времени
            </div>
          </div>
        </div>

        {/* Toolbar: Tabs + Global Reserve Controls + Price Upload/Template */}
        <div className="no-print px-5 py-2.5 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('rooms')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'rooms'
                  ? 'bg-white text-[#2563EB] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              По комнатам ({estimate.roomRows.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('spec')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'spec'
                  ? 'bg-white text-[#2563EB] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Сводная спецификация ({estimate.specRows.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-slate-600 bg-white border border-slate-200 rounded-md px-2.5 py-1">
              <span>Запас пол:</span>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={settings.floorWastePercent}
                onChange={(e) =>
                  handleGlobalWasteChange('floor', parseFloat(e.target.value))
                }
                className="w-11 text-right font-mono-num font-semibold text-slate-900 outline-none bg-transparent"
              />
              <span className="text-slate-400">%</span>
            </label>

            <label className="flex items-center gap-1.5 text-xs text-slate-600 bg-white border border-slate-200 rounded-md px-2.5 py-1">
              <span>Запас стены:</span>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={settings.wallWastePercent}
                onChange={(e) =>
                  handleGlobalWasteChange('wall', parseFloat(e.target.value))
                }
                className="w-11 text-right font-mono-num font-semibold text-slate-900 outline-none bg-transparent"
              />
              <span className="text-slate-400">%</span>
            </label>

            <button
              type="button"
              onClick={handleDownloadTemplateCsv}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Скачать шаблон прайса (CSV)</span>
            </button>

            <button
              type="button"
              onClick={() => priceFileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#2563EB] bg-[#EFF6FF] hover:bg-blue-100 border border-[#BFDBFE] rounded-md transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Загрузить свой прайс (JSON/CSV)</span>
            </button>
            <input
              ref={priceFileInputRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadCustomPrice(file);
                e.target.value = '';
              }}
            />

            {hasOverrides && (
              <button
                type="button"
                onClick={handleResetPrices}
                title="Вернуть базовые цены и запасы каталога"
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Сбросить</span>
              </button>
            )}
          </div>
        </div>

        {/* Main Scrollable Content */}
        <div className="print-estimate-scroll flex-1 overflow-y-auto cad-scroll p-5 space-y-5">
          {/* TAB 1: ПО КОМНАТАМ */}
          <div className={activeTab === 'rooms' ? 'block' : 'hidden print-only'}>
            <h3 className="hidden print-only text-sm font-bold text-slate-900 mb-2">
              1. Расчёт материалов по комнатам
            </h3>
            {estimate.roomRows.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  Замкнутые помещения на плане не обнаружены
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Замкните контур стен или загрузите один из готовых шаблонов в верхней панели, чтобы рассчитать площади пола, стен и отделку.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {estimate.roomRows.map((row) => {
                  const floorRowKey = `room_floor:${row.roomId}`;
                  const wallRowKey = `room_wall:${row.roomId}`;
                  return (
                    <div
                      key={row.roomId}
                      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                    >
                      {/* Room Title Row */}
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold text-slate-900">
                            {row.roomName}
                          </span>
                          <span className="text-xs text-slate-500 font-mono-num">
                            Пол: {row.floorAreaNet.toFixed(2)} м² · Периметр:{' '}
                            {row.perimeter.toFixed(2)} м · Высота:{' '}
                            {row.wallHeight.toFixed(2)} м
                            {row.openingsCount > 0 &&
                              ` · Вычет проёмов (${row.openingsCount}): −${row.openingsDeductedArea.toFixed(2)} м²`}
                          </span>
                        </div>
                        <div className="text-sm font-mono-num font-bold text-slate-900">
                          Итого по комнате: {formatRub(row.roomTotal)}
                        </div>
                      </div>

                      {/* Room Floor & Wall Calculation Table */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 text-left">
                              <th className="py-2 px-4 w-28">Поверхность</th>
                              <th className="py-2 px-3 min-w-[220px]">
                                Материал из каталога
                              </th>
                              <th className="py-2 px-3 text-right whitespace-nowrap">
                                Чистая пл.
                              </th>
                              <th className="py-2 px-3 text-right whitespace-nowrap">
                                Запас %
                              </th>
                              <th className="py-2 px-3 text-right whitespace-nowrap">
                                К закупке
                              </th>
                              <th className="py-2 px-3 text-right whitespace-nowrap">
                                Цена, ₽/м²
                              </th>
                              <th className="py-2 px-4 text-right whitespace-nowrap">
                                Сумма
                              </th>
                              <th className="no-print py-2 px-3 text-center w-12">
                                Магазин
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {/* Floor Row */}
                            <tr className="hover:bg-slate-50/60">
                              <td className="py-2.5 px-4 font-semibold text-slate-700">
                                Пол
                              </td>
                              <td className="py-2.5 px-3">
                                <select
                                  value={row.floorMaterialKey}
                                  onChange={(e) => {
                                    const opt = findFinishOption(e.target.value);
                                    if (opt) onApplyRoomFloorOption(row.roomId, opt);
                                  }}
                                  className="w-full max-w-[280px] rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-[#2563EB] outline-none"
                                >
                                  <optgroup label="Базовые покрытия">
                                    {floorOptions
                                      .filter((o) => o.group === 'base')
                                      .map((o) => (
                                        <option key={o.key} value={o.key}>
                                          {o.label} ({o.defaultPrice} ₽/м²)
                                        </option>
                                      ))}
                                  </optgroup>
                                  <optgroup label="Lemana Pro (каталог)">
                                    {floorOptions
                                      .filter((o) => o.group === 'lemana')
                                      .map((o) => (
                                        <option key={o.key} value={o.key}>
                                          {o.label} ({o.defaultPrice} ₽/м²)
                                        </option>
                                      ))}
                                  </optgroup>
                                </select>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono-num text-slate-600">
                                {row.floorAreaNet.toFixed(2)} м²
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  step={1}
                                  value={row.floorWastePercent}
                                  onChange={(e) => {
                                    const v = parseFloat(e.target.value);
                                    if (!isNaN(v)) {
                                      updateRowOverride(floorRowKey, {
                                        wastePercent: Math.max(0, Math.min(100, v)),
                                      });
                                    }
                                  }}
                                  aria-label={`Запас для пола (${row.roomName})`}
                                  className="w-14 rounded border border-slate-200 bg-white px-1.5 py-1 text-right font-mono-num font-semibold text-slate-900 focus:border-[#2563EB] outline-none"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-slate-900">
                                {row.floorAreaWithWaste.toFixed(2)} м²
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <input
                                  type="number"
                                  min={0}
                                  step={10}
                                  value={row.floorUnitPrice}
                                  onChange={(e) => {
                                    const v = parseFloat(e.target.value);
                                    if (!isNaN(v)) {
                                      updateRowOverride(floorRowKey, {
                                        unitPrice: Math.max(0, Math.round(v)),
                                      });
                                    }
                                  }}
                                  aria-label={`Цена пола (${row.roomName})`}
                                  className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono-num font-semibold text-slate-900 focus:border-[#2563EB] outline-none"
                                />
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                                {formatRub(row.floorTotal)}
                              </td>
                              <td className="no-print py-2.5 px-3 text-center">
                                <a
                                  href={row.floorStoreUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Найти в магазине Lemana Pro"
                                  className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-slate-200 text-slate-500 hover:text-[#15803D] hover:border-[#15803D]/40 hover:bg-[#15803D]/5 transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              </td>
                            </tr>

                            {/* Walls Row */}
                            <tr className="hover:bg-slate-50/60">
                              <td className="py-2.5 px-4 font-semibold text-slate-700">
                                Стены
                              </td>
                              <td className="py-2.5 px-3">
                                <select
                                  value={row.wallMaterialKey}
                                  onChange={(e) => {
                                    const opt = findFinishOption(e.target.value);
                                    if (opt) onApplyRoomWallOption(row.roomId, opt);
                                  }}
                                  className="w-full max-w-[280px] rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-[#2563EB] outline-none"
                                >
                                  <optgroup label="Базовая отделка">
                                    {wallOptions
                                      .filter((o) => o.group === 'base')
                                      .map((o) => (
                                        <option key={o.key} value={o.key}>
                                          {o.label} ({o.defaultPrice} ₽/м²)
                                        </option>
                                      ))}
                                  </optgroup>
                                  <optgroup label="Lemana Pro (каталог)">
                                    {wallOptions
                                      .filter((o) => o.group === 'lemana')
                                      .map((o) => (
                                        <option key={o.key} value={o.key}>
                                          {o.label} ({o.defaultPrice} ₽/м²)
                                        </option>
                                      ))}
                                  </optgroup>
                                </select>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono-num text-slate-600">
                                {row.wallAreaNet.toFixed(2)} м²
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  step={1}
                                  value={row.wallWastePercent}
                                  onChange={(e) => {
                                    const v = parseFloat(e.target.value);
                                    if (!isNaN(v)) {
                                      updateRowOverride(wallRowKey, {
                                        wastePercent: Math.max(0, Math.min(100, v)),
                                      });
                                    }
                                  }}
                                  aria-label={`Запас для стен (${row.roomName})`}
                                  className="w-14 rounded border border-slate-200 bg-white px-1.5 py-1 text-right font-mono-num font-semibold text-slate-900 focus:border-[#2563EB] outline-none"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-slate-900">
                                {row.wallAreaWithWaste.toFixed(2)} м²
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <input
                                  type="number"
                                  min={0}
                                  step={10}
                                  value={row.wallUnitPrice}
                                  onChange={(e) => {
                                    const v = parseFloat(e.target.value);
                                    if (!isNaN(v)) {
                                      updateRowOverride(wallRowKey, {
                                        unitPrice: Math.max(0, Math.round(v)),
                                      });
                                    }
                                  }}
                                  aria-label={`Цена стен (${row.roomName})`}
                                  className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono-num font-semibold text-slate-900 focus:border-[#2563EB] outline-none"
                                />
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                                {formatRub(row.wallTotal)}
                              </td>
                              <td className="no-print py-2.5 px-3 text-center">
                                <a
                                  href={row.wallStoreUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Найти в магазине Lemana Pro"
                                  className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-slate-200 text-slate-500 hover:text-[#15803D] hover:border-[#15803D]/40 hover:bg-[#15803D]/5 transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* TAB 2: СВОДНАЯ СПЕЦИФИКАЦИЯ */}
          <div className={activeTab === 'spec' ? 'block' : 'hidden print-only'}>
            <h3 className="hidden print-only text-sm font-bold text-slate-900 mt-4 mb-2">
              2. Сводная спецификация материалов, проёмов и мебели
            </h3>

            {/* Filter & Search bar */}
            <div className="no-print flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1 flex-wrap">
                {(
                  [
                    { id: 'all', label: 'Все позиции' },
                    { id: 'floor', label: 'Пол' },
                    { id: 'wall', label: 'Стены' },
                    { id: 'opening', label: 'Двери и окна' },
                    { id: 'furniture', label: 'Мебель и техника' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSpecFilter(f.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      specFilter === f.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={specSearch}
                  onChange={(e) => setSpecSearch(e.target.value)}
                  placeholder="Поиск по названию или бренду..."
                  className="w-full rounded-md border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#2563EB] outline-none"
                />
              </div>
            </div>

            {filteredSpecRows.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500">
                Позиции по заданному фильтру не найдены. Добавьте комнаты, двери, окна или мебель на план.
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 text-left">
                      <th className="py-2.5 px-4">Наименование и бренд</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Габариты / Объём</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Кол-во</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Запас %</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">К закупке</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Цена за ед.</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">Итого</th>
                      <th className="no-print py-2.5 px-3 text-center whitespace-nowrap">
                        Найти в магазине
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSpecRows.map((item) => (
                      <tr key={item.key} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.sectionLabel} · {item.storeOrCategory}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono-num text-slate-600 whitespace-nowrap">
                          {item.dimensions}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-slate-700 whitespace-nowrap">
                          {item.unit === 'м²'
                            ? `${item.qtyNet.toFixed(2)} ${item.unit}`
                            : `${item.qtyNet} ${item.unit}`}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {item.editableWaste ? (
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={1}
                              value={item.wastePercent}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                if (!isNaN(v)) {
                                  const clamped = Math.max(0, Math.min(100, v));
                                  // Apply to material key and clear room-specific waste overrides for rooms using this material
                                  const nextOverrides = { ...settings.overrides };
                                  nextOverrides[item.priceKey] = {
                                    ...nextOverrides[item.priceKey],
                                    wastePercent: clamped,
                                  };
                                  const matchRooms = estimate.roomRows.filter((r) =>
                                    item.section === 'floor'
                                      ? r.floorMaterialKey === item.priceKey
                                      : r.wallMaterialKey === item.priceKey
                                  );
                                  for (const mr of matchRooms) {
                                    const rk =
                                      item.section === 'floor'
                                        ? `room_floor:${mr.roomId}`
                                        : `room_wall:${mr.roomId}`;
                                    if (nextOverrides[rk]?.wastePercent !== undefined) {
                                      const { wastePercent: _w, ...rest } = nextOverrides[rk];
                                      if (Object.keys(rest).length === 0) {
                                        delete nextOverrides[rk];
                                      } else {
                                        nextOverrides[rk] = rest;
                                      }
                                    }
                                  }
                                  onUpdateEstimateSettings({
                                    ...settings,
                                    overrides: nextOverrides,
                                  });
                                }
                              }}
                              aria-label={`Запас для ${item.name}`}
                              className="w-14 rounded border border-slate-200 bg-white px-1.5 py-1 text-right font-mono-num font-semibold text-slate-900 focus:border-[#2563EB] outline-none"
                            />
                          ) : (
                            <span className="font-mono-num text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                          {item.unit === 'м²'
                            ? `${item.qtyWithWaste.toFixed(2)} ${item.unit}`
                            : `${item.qtyWithWaste} ${item.unit}`}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            min={0}
                            step={item.unit === 'м²' ? 10 : 100}
                            value={item.unitPrice}
                            onChange={(e) => {
                              const v = parseFloat(e.target.value);
                              if (!isNaN(v)) {
                                const rounded = Math.max(0, Math.round(v));
                                const nextOverrides = { ...settings.overrides };
                                nextOverrides[item.priceKey] = {
                                  ...nextOverrides[item.priceKey],
                                  unitPrice: rounded,
                                };
                                // If editing finish material price in summary, also sync room-specific overrides for that material
                                if (item.section === 'floor' || item.section === 'wall') {
                                  const matchRooms = estimate.roomRows.filter((r) =>
                                    item.section === 'floor'
                                      ? r.floorMaterialKey === item.priceKey
                                      : r.wallMaterialKey === item.priceKey
                                  );
                                  for (const mr of matchRooms) {
                                    const rk =
                                      item.section === 'floor'
                                        ? `room_floor:${mr.roomId}`
                                        : `room_wall:${mr.roomId}`;
                                    if (nextOverrides[rk]?.unitPrice !== undefined) {
                                      const { unitPrice: _p, ...rest } = nextOverrides[rk];
                                      if (Object.keys(rest).length === 0) {
                                        delete nextOverrides[rk];
                                      } else {
                                        nextOverrides[rk] = rest;
                                      }
                                    }
                                  }
                                }
                                onUpdateEstimateSettings({
                                  ...settings,
                                  overrides: nextOverrides,
                                });
                              }
                            }}
                            aria-label={`Цена за ед. для ${item.name}`}
                            className="w-24 rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono-num font-semibold text-slate-900 focus:border-[#2563EB] outline-none"
                          />
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                          {formatRub(item.total)}
                        </td>
                        <td className="no-print py-2.5 px-3 text-center">
                          <a
                            href={item.storeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-[#F0FDF4] hover:border-[#15803D]/40 hover:text-[#15803D] px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors whitespace-nowrap"
                          >
                            <span>
                              {item.storeBrand === 'hoff' ? 'Hoff' : 'Лемана ПРО'}
                            </span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-200">
                      <td
                        colSpan={6}
                        className="py-3 px-4 text-right text-xs font-bold text-slate-700"
                      >
                        Итого по спецификации:
                      </td>
                      <td className="py-3 px-4 text-right text-sm font-mono-num font-bold text-slate-900 whitespace-nowrap">
                        {formatRub(
                          filteredSpecRows.reduce((s, r) => s + r.total, 0)
                        )}
                      </td>
                      <td className="no-print" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer Disclaimer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 shrink-0 text-[11px] text-slate-500">
          <span>
            Ориентировочный расчёт по базовому прайсу каталога (цены можно редактировать вручную или загрузить свой прайс)
          </span>
          <span className="font-mono-num font-semibold text-slate-800">
            Итого: {formatRub(estimate.grandTotalCost)}
          </span>
        </div>
      </div>
    </div>
  );
};
