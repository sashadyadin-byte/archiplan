import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Link2, Share2, X } from 'lucide-react';

interface ShareLinkModalProps {
  isOpen: boolean;
  projectName: string;
  shareUrl: string;
  copiedInitially: boolean;
  onClose: () => void;
}

export const ShareLinkModal: React.FC<ShareLinkModalProps> = ({
  isOpen,
  projectName,
  shareUrl,
  copiedInitially,
  onClose,
}) => {
  const [copied, setCopied] = useState(copiedInitially);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCopied(copiedInitially);
  }, [copiedInitially, shareUrl, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isLocalFile = shareUrl.startsWith('file:');
  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async () => {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
    }

    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } else if (inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: projectName ? `АрхиПлан — ${projectName}` : 'АрхиПлан — план квартиры',
        url: shareUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 leading-tight">
                Поделиться ссылкой на план
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Вся планировка, отделка и мебель зашиты прямо в адрес ссылки
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {copied && (
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Ссылка скопирована в буфер обмена — можно отправлять в мессенджер или почту.</span>
          </div>
        )}

        {isLocalFile && (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 leading-relaxed">
            Вы открыли сохранённый локальный HTML-файл (<span className="font-mono">file://</span>). Такая ссылка откроется только на этом устройстве. Чтобы передать проект другому человеку, отправьте JSON-файл или офлайн-HTML.
          </div>
        )}

        <div className="space-y-2">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Готовая ссылка ({shareUrl.length} симв.)
          </label>
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              onClick={(e) => e.currentTarget.select()}
              aria-label="Ссылка на план"
              className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700 focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Скопировано</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Скопировать</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500">
            Открывший ссылку увидит точную копию плана и сможет редактировать её у себя.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Отправить…</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-100 hover:bg-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors"
            >
              Готово
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
