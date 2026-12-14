import React from 'react';
import { AlertTriangle, Radio, X } from 'lucide-react';

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = 'Delete',
  variant = 'danger', // 'danger' | 'primary'
  onConfirm,
  onClose,
}) {
  if (!isOpen) return null;

  const isPrimary = variant === 'primary';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xl flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm apple-glass-elevated rounded-3xl p-6"
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                isPrimary ? 'bg-[#30D158]/15' : 'bg-[#FF453A]/15'
              }`}
            >
              {isPrimary ? (
                <Radio size={20} className="text-[#30D158]" />
              ) : (
                <AlertTriangle size={20} className="text-[#FF453A]" />
              )}
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">{title}</h3>
              <p className="text-xs text-white/60 mt-0.5">{message}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/8 hover:bg-white/15 text-white/75 cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/16 text-white text-sm font-medium cursor-pointer transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm?.();
              onClose();
            }}
            className={`flex-1 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer transition ${
              isPrimary
                ? 'bg-[#FA243C] hover:bg-[#ff374e]'
                : 'bg-[#FF453A] hover:bg-[#ff5b52]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
