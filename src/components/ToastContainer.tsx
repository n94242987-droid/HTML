import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useFaceMark } from '../store/FaceMarkContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useFaceMark();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)]"
    >
      {toasts.map((toast) => {
        const tone =
          toast.type === 'success'
            ? 'border-success/40 bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
            : toast.type === 'error'
              ? 'border-light-error/40 dark:border-dark-error/40 bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
              : toast.type === 'warning'
                ? 'border-warning/40 bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
                : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface';

        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? XCircle
              : toast.type === 'warning'
                ? AlertTriangle
                : Info;

        const iconColor =
          toast.type === 'success'
            ? 'text-success'
            : toast.type === 'error'
              ? 'text-light-error dark:text-dark-error'
              : toast.type === 'warning'
                ? 'text-warning'
                : 'text-light-primary dark:text-dark-secondary';

        return (
          <div
            key={toast.id}
            role="status"
            className={`animate-fade-in-up flex items-center gap-3 px-4 py-3 rounded-xl border shadow-xl backdrop-blur-md ${tone}`}
          >
            <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
            <span className="text-[13px] leading-snug flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
