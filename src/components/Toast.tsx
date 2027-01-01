import { X } from 'lucide-react';
import type { ToastMessage } from '../types/smm';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-22 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)]"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const accentClass =
          toast.tone === 'error'
            ? 'bg-rose-600 text-white border-rose-500'
            : toast.tone === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-indigo-600 text-white border-indigo-400';
        return (
          <div
            key={toast.id}
            className={`flex items-start justify-between gap-3 px-4 py-3 rounded-xl border text-sm shadow-xl ${accentClass}`}
          >
            <span className="leading-snug font-medium">{toast.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="opacity-80 hover:opacity-100 shrink-0 mt-0.5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
