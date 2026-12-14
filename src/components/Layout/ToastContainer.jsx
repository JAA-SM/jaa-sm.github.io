import React from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-md w-[calc(100vw-2rem)] no-print">
      {toasts.map((toast) => {
        const styles =
          toast.type === 'warning'
            ? 'border-amber-500/40 bg-amber-950/90 text-amber-100'
            : toast.type === 'info'
            ? 'border-cyan-500/40 bg-slate-900/95 text-cyan-100'
            : 'border-emerald-500/40 bg-slate-900/95 text-emerald-50';

        const Icon =
          toast.type === 'warning'
            ? AlertTriangle
            : toast.type === 'info'
            ? Info
            : CheckCircle2;

        const iconColor =
          toast.type === 'warning'
            ? 'text-amber-400'
            : toast.type === 'info'
            ? 'text-cyan-400'
            : 'text-emerald-400';

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 px-4 py-3 rounded-xl border shadow-xl backdrop-blur-md ${styles}`}
          >
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
            <p className="text-xs sm:text-sm font-medium flex-1 leading-snug">{toast.message}</p>
            <button
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
