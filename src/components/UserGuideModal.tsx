import React, { useEffect, useState } from 'react';
import {
  Armchair,
  BookOpen,
  Box,
  Download,
  PenTool,
  Smartphone,
  Sparkles,
  Store,
  X,
} from 'lucide-react';

interface UserGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideTab = 'all' | 'start' | 'draw' | 'finishes' | 'furniture' | 'view3d' | 'ipad' | 'save';

const TABS: { id: GuideTab; label: string }[] = [
  { id: 'all', label: 'Всё сразу' },
  { id: 'start', label: 'Быстрый старт' },
  { id: 'draw', label: 'Стены и проёмы' },
  { id: 'finishes', label: 'Отделка Lemana Pro' },
  { id: 'furniture', label: 'Мебель' },
  { id: 'view3d', label: '3D-вид' },
  { id: 'ipad', label: 'На iPad' },
  { id: 'save', label: 'Сохранение' },
];

export const UserGuideModal: React.FC<UserGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<GuideTab>('all');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const show = (id: Exclude<GuideTab, 'all'>) =>
    activeTab === 'all' || activeTab === id;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-guide-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="user-guide-title"
                className="text-base font-bold text-slate-900 truncate"
              >
                Инструкция пользователя «АрхиПлан»
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Простое руководство по 2D-чертежу, расстановке мебели и 3D-просмотру
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть инструкцию"
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Filter Pills */}
        <div className="px-5 py-2.5 border-b border-slate-100 bg-white flex items-center gap-1.5 overflow-x-auto cad-scroll shrink-0">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                  active
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto cad-scroll p-5 space-y-4 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
          {show('start') && (
            <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
              <div className="flex items-center gap-2 mb-2.5">
                <Sparkles className="w-4 h-4 text-[#2563EB]" />
                <h3 className="text-sm font-bold text-slate-900">
                  1. Быстрый старт — как устроен экран
                </h3>
              </div>
              <ul className="space-y-1.5 text-slate-600">
                <li>
                  <strong className="text-slate-900">Верхняя панель:</strong> название проекта (можно нажать и переименовать), переключение <strong>«2D План» / «3D Вид»</strong>, отмена действия, меню <strong>«Шаблоны»</strong> с готовыми дизайнерскими планировками, кнопка <strong>«Смета»</strong>, магазин отделки, экспорт и кнопка <strong>«Инструкция»</strong>.
                </li>
                <li>
                  <strong className="text-slate-900">Левая панель:</strong> инструменты рисования (стены, комнаты, двери, окна) и расширенный каталог мебели с фильтрами по брендам <strong>Hoff и Lemana Pro</strong>.
                </li>
                <li>
                  <strong className="text-slate-900">Центральная область:</strong> рабочий чертёж с привязкой к сетке 10 см или объёмная 3D-модель квартиры.
                </li>
                <li>
                  <strong className="text-slate-900">Правая панель:</strong> точные размеры, угол поворота, цвет и параметры того объекта, который сейчас выбран на плане (переключатель единиц <strong>м / см</strong> находится сверху справа).
                </li>
                <li>
                  <strong className="text-slate-900">Нижняя строка:</strong> общая площадь всех комнат в м², текущий масштаб и кнопка включения/отключения привязки к сетке.
                </li>
              </ul>
            </section>
          )}

          {show('draw') && (
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 mb-2.5">
                <PenTool className="w-4 h-4 text-[#2563EB]" />
                <h3 className="text-sm font-bold text-slate-900">
                  2. Стены, комнаты, двери и окна
                </h3>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 text-slate-600">
                <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                  <div className="font-semibold text-slate-900 mb-1">
                    Рисование стен (W)
                  </div>
                  <p>
                    Кликните начальную точку и ведите линию к следующей — стены автоматически стыкуются с углами и сеткой. Двойной клик, правая кнопка или <strong>Esc</strong> завершают цепочку стен.
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                  <div className="font-semibold text-slate-900 mb-1">
                    Точная длина стены с клавиатуры
                  </div>
                  <p>
                    Нажмите прямо на <strong>табличку с размером</strong> (например, <code>3.20 м</code>) рядом со стеной на чертеже и введите точное число — стена перестроится сама.
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                  <div className="font-semibold text-slate-900 mb-1">
                    Добавить комнату (B)
                  </div>
                  <p>
                    Потяните прямоугольник по диагонали — программа сразу построит 4 стены и рассчитает площадь в м². Нажмите на центр комнаты, чтобы поменять название и покрытие пола.
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                  <div className="font-semibold text-slate-900 mb-1">
                    Двери (D) и Окна (N)
                  </div>
                  <p>
                    Наведите курсор или коснитесь стены и кликните — проём встанет на место. Выберите дверь, чтобы в правой панели поменять ширину, сторону петель и направление открывания.
                  </p>
                </div>
              </div>
            </section>
          )}

          {show('finishes') && (
            <section className="rounded-xl border border-[#15803D]/25 bg-[#F0FDF4]/60 p-4">
              <div className="flex items-center gap-2 mb-2.5">
                <Store className="w-4 h-4 text-[#15803D]" />
                <h3 className="text-sm font-bold text-slate-900">
                  3. Отделка стен и пола + Магазин Lemana Pro
                </h3>
              </div>
              <ul className="space-y-1.5 text-slate-600">
                <li>
                  <strong className="text-slate-900">Отделка стен:</strong> выберите любую стену (в 2D или 3D) и в правой панели укажите <strong>фактуру</strong> (краска, обои флизелиновые, обои в полоску или с рисунком, реечные 3D-панели, панели под мрамор/камень, плитка «кабанчик», кирпич, штукатурка) и любой цвет. Кнопка <em>«Применить эту отделку ко всем стенам»</em> обновит всю квартиру сразу.
                </li>
                <li>
                  <strong className="text-slate-900">Покрытия пола:</strong> нажмите на комнату и выберите материал пола — <strong>ламинат, дубовый паркет, линолеум, светлая плитка, керамогранит, микроцемент или ковролин</strong>, а также настройте желаемый оттенок.
                </li>
                <li>
                  <strong className="text-slate-900">Магазин отделочных материалов Lemana Pro:</strong> откройте кнопкой <strong>«Отделка»</strong> в верхней панели, слева под инструментами или прямо из свойств стены/комнаты. Переключайтесь между <em>«Для стен»</em> и <em>«Для пола»</em>, выбирайте цель (выбранная стена, стены конкретной комнаты, вся квартира) и применяйте популярные материалы Lemana Pro в один клик — все фактуры сразу появятся в <strong>«3D Виде»</strong> и в режиме <strong>«Прогулка»</strong>.
                </li>
              </ul>
            </section>
          )}

          {show('furniture') && (
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 mb-2.5">
                <Armchair className="w-4 h-4 text-[#2563EB]" />
                <h3 className="text-sm font-bold text-slate-900">
                  4. Расстановка и настройка мебели
                </h3>
              </div>
              <ul className="space-y-1.5 text-slate-600">
                <li>
                  <strong className="text-slate-900">Выбор в каталоге:</strong> используйте вкладки комнат (<em>Гостиная, Спальня, Кухня, Санузел</em>) и кнопки брендов <strong>Все / Hoff / Lemana Pro</strong> — в каталоге собрано более 70 моделей мебели и сантехники.
                </li>
                <li>
                  <strong className="text-slate-900">Добавление на план:</strong> перетащите карточку с предметом прямо в нужную комнату или просто нажмите на неё — мебель появится в центре экрана.
                </li>
                <li>
                  <strong className="text-slate-900">Поворот и размер:</strong> потяните за верхний кружок над выбранным предметом для плавного вращения, за уголки рамки — для изменения габаритов, либо используйте кнопки <strong>±15° / 90°</strong> и поля размеров справа.
                </li>
                <li>
                  <strong className="text-slate-900">Копия и удаление:</strong> в правой панели есть кнопка <strong>«Дублировать»</strong> (удобно для стульев или тумб) и <strong>«Удалить»</strong> (также работает клавиша <code>Delete</code> / <code>Backspace</code>).
                </li>
                <li>
                  <strong className="text-slate-900">Готовые дизайнерские шаблоны:</strong> откройте меню <strong>«Шаблоны»</strong> сверху, чтобы переключиться между тремя продуманными планировками (<em>1-комнатная 36,3 м²</em>, <em>Евродвушка 48,5 м²</em>, <em>Студия 27,0 м²</em>) с эргономичной расстановкой мебели Hoff и Lemana Pro.
                </li>
              </ul>
            </section>
          )}

          {show('view3d') && (
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 mb-2.5">
                <Box className="w-4 h-4 text-[#2563EB]" />
                <h3 className="text-sm font-bold text-slate-900">
                  5. 3D-просмотр и режим прогулки
                </h3>
              </div>
              <p className="text-slate-600 mb-2">
                Нажмите <strong>«3D Вид»</strong> в верхней панели — 3D-сцена строится автоматически из вашего 2D-плана со всеми стенами, окнами, дверными проёмами, полом и объёмной мебелью. Внизу экрана доступны 3 режима камеры:
              </p>
              <div className="grid sm:grid-cols-3 gap-2.5 text-slate-600">
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <div className="font-semibold text-slate-900 mb-0.5">Орбита 3D</div>
                  <p>Вращайте квартиру вокруг центра, приближайте и оценивайте расстановку под любым углом.</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <div className="font-semibold text-slate-900 mb-0.5">Вид сверху</div>
                  <p>Удобный обзор всей планировки сверху в объёме с тенями и реальными пропорциями.</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <div className="font-semibold text-slate-900 mb-0.5">Прогулка (1.65 м)</div>
                  <p>Камера на уровне глаз человека. Ходите клавишами <strong>WASD</strong> / стрелками или кнопками на экране и смотрите по сторонам.</p>
                </div>
              </div>
            </section>
          )}

          {show('ipad') && (
            <section className="rounded-xl border border-slate-200 bg-[#F8FAFF] p-4">
              <div className="flex items-center gap-2 mb-2.5">
                <Smartphone className="w-4 h-4 text-[#2563EB]" />
                <h3 className="text-sm font-bold text-slate-900">
                  6. Управление на iPad и сенсорном экране
                </h3>
              </div>
              <ul className="space-y-1.5 text-slate-600">
                <li>
                  <strong className="text-slate-900">Масштаб и перемещение по плану:</strong> разведите или сведите <strong>два пальца</strong> для приближения; двигайте <strong>двумя пальцами</strong>, чтобы сдвинуть чертёж.
                </li>
                <li>
                  <strong className="text-slate-900">Рисование стен одним пальцем:</strong> выберите «Рисование стен», поставьте палец в начало, проведите до конца стены и отпустите — или нажимайте по очереди на угловые точки.
                </li>
                <li>
                  <strong className="text-slate-900">Перетаскивание мебели:</strong> потяните нужный предмет из левой панели вправо прямо на чертёж (либо просто коснитесь карточки).
                </li>
                <li>
                  <strong className="text-slate-900">Ввод точного размера:</strong> коснитесь таблички с длиной стены на плане, чтобы открыть клавиатуру и ввести точное значение.
                </li>
              </ul>
            </section>
          )}

          {show('save') && (
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 mb-2.5">
                <Download className="w-4 h-4 text-[#2563EB]" />
                <h3 className="text-sm font-bold text-slate-900">
                  7. Сохранение проектов и работа без интернета
                </h3>
              </div>
              <ul className="space-y-1.5 text-slate-600">
                <li>
                  <strong className="text-slate-900">Автосохранение:</strong> план автоматически запоминается в браузере при каждом изменении — ничего не потеряется при обновлении страницы.
                </li>
                <li>
                  <strong className="text-slate-900">Сохранить / Загрузить JSON:</strong> сохраните планировку в файл на компьютер или iPad, чтобы делать разные варианты расстановки и открывать их позже.
                </li>
                <li>
                  <strong className="text-slate-900">Экспорт в PNG:</strong> скачивает готовое изображение текущего 2D-чертежа или 3D-ракурса.
                </li>
                <li>
                  <strong className="text-slate-900">Смета и спецификация:</strong> нажмите <strong>«Смета»</strong> в верхней панели для расчёта площади пола и стен с учётом проёмов и запаса, подбора материалов прямо в таблице, загрузки своего прайса (JSON/CSV), экспорта в CSV для Excel, печати в PDF и быстрого поиска товаров в Hoff и Lemana Pro.
                </li>
                <li>
                  <strong className="text-slate-900">Скачать офлайн-HTML:</strong> создаёт единый автономный файл с уже вшитым текущим планом. На iPad откройте его в Safari и выберите <em>«Поделиться» → «Сохранить в Файлы»</em> — приложение будет работать полностью без интернета.
                </li>
              </ul>
            </section>
          )}

          {/* Hotkeys bar */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600">
            <span className="font-semibold text-slate-800">Горячие клавиши:</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono-num text-slate-800">V</kbd> Выбор</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono-num text-slate-800">W</kbd> Стена</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono-num text-slate-800">B</kbd> Комната</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono-num text-slate-800">D</kbd> Дверь</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono-num text-slate-800">N</kbd> Окно</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono-num text-slate-800">R</kbd> Поворот 15°</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono-num text-slate-800">Ctrl+Z</kbd> Отмена</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono-num text-slate-800">Пробел + мышь</kbd> Сдвиг</span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-slate-500">
            Все данные хранятся локально на вашем устройстве.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors"
          >
            Понятно, закрыть
          </button>
        </div>
      </div>
    </div>
  );
};
