'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type DialogVariant = 'success' | 'error' | 'warning' | 'info';

export interface AlertOptions {
  title?: string;
  message: string;
  variant?: DialogVariant;
  buttonText?: string;
}

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
}

export interface ToastOptions {
  title?: string;
  message: string;
  variant?: DialogVariant;
  durationMs?: number;
}

interface ActiveDialogState {
  mode: 'alert' | 'confirm';
  title: string;
  message: string;
  variant: DialogVariant | 'danger' | 'primary';
  confirmText: string;
  cancelText: string;
}

interface ToastItem {
  id: number;
  title?: string;
  message: string;
  variant: DialogVariant;
}

interface DialogContextValue {
  showAlert: (options: AlertOptions | string) => Promise<void>;
  showConfirm: (options: ConfirmOptions | string) => Promise<boolean>;
  showToast: (options: ToastOptions | string) => void;
}

const DialogContext = createContext<DialogContextValue | null>(null);

const DEFAULT_TITLES: Record<DialogVariant, string> = {
  success: 'Berhasil',
  error: 'Terjadi Kesalahan',
  warning: 'Perhatian',
  info: 'Informasi',
};

const VARIANT_STYLES: Record<
  DialogVariant,
  { iconBg: string; iconText: string; ring: string; button: string; toastBorder: string }
> = {
  success: {
    iconBg: 'bg-emerald-50',
    iconText: 'text-emerald-600',
    ring: 'ring-emerald-100',
    button: 'bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500',
    toastBorder: 'border-emerald-200',
  },
  error: {
    iconBg: 'bg-rose-50',
    iconText: 'text-rose-600',
    ring: 'ring-rose-100',
    button: 'bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-500',
    toastBorder: 'border-rose-200',
  },
  warning: {
    iconBg: 'bg-amber-50',
    iconText: 'text-amber-600',
    ring: 'ring-amber-100',
    button: 'bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-500',
    toastBorder: 'border-amber-200',
  },
  info: {
    iconBg: 'bg-sky-50',
    iconText: 'text-sky-600',
    ring: 'ring-sky-100',
    button: 'bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500',
    toastBorder: 'border-sky-200',
  },
};

function VariantIcon({ variant, className }: { variant: DialogVariant; className?: string }) {
  switch (variant) {
    case 'success':
      return <CheckCircle2 className={className} />;
    case 'error':
      return <XCircle className={className} />;
    case 'warning':
      return <AlertTriangle className={className} />;
    default:
      return <Info className={className} />;
  }
}

export function DialogProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<ActiveDialogState | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);
  const toastIdRef = useRef(0);

  const closeDialog = useCallback((result: boolean) => {
    setDialog(null);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(result);
  }, []);

  const showAlert = useCallback((input: AlertOptions | string) => {
    const opts: AlertOptions = typeof input === 'string' ? { message: input } : input;
    const variant: DialogVariant = opts.variant ?? 'info';
    return new Promise<void>((resolve) => {
      resolverRef.current = () => resolve();
      setDialog({
        mode: 'alert',
        title: opts.title ?? DEFAULT_TITLES[variant],
        message: opts.message,
        variant,
        confirmText: opts.buttonText ?? 'Mengerti',
        cancelText: '',
      });
    });
  }, []);

  const showConfirm = useCallback((input: ConfirmOptions | string) => {
    const opts: ConfirmOptions = typeof input === 'string' ? { message: input } : input;
    const variant = opts.variant ?? 'danger';
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setDialog({
        mode: 'confirm',
        title: opts.title ?? (variant === 'danger' ? 'Konfirmasi Penghapusan' : 'Konfirmasi Tindakan'),
        message: opts.message,
        variant,
        confirmText: opts.confirmText ?? (variant === 'danger' ? 'Ya, Hapus' : 'Ya, Lanjutkan'),
        cancelText: opts.cancelText ?? 'Batal',
      });
    });
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (input: ToastOptions | string) => {
      const opts: ToastOptions = typeof input === 'string' ? { message: input } : input;
      const id = ++toastIdRef.current;
      const variant: DialogVariant = opts.variant ?? 'info';
      const durationMs = opts.durationMs ?? 4500;
      setToasts((prev) => [...prev.slice(-3), { id, title: opts.title, message: opts.message, variant }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, durationMs);
    },
    [dismissToast]
  );

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDialog(false);
      } else if (event.key === 'Enter' && dialog.mode === 'alert') {
        closeDialog(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, closeDialog]);

  const resolvedVisualVariant: DialogVariant =
    dialog?.variant === 'danger'
      ? 'warning'
      : dialog?.variant === 'primary'
        ? 'info'
        : dialog?.variant ?? 'info';

  const visual = VARIANT_STYLES[resolvedVisualVariant];
  const confirmButtonClass =
    dialog?.variant === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-500'
      : visual.button;

  return (
    <DialogContext.Provider value={{ showAlert, showConfirm, showToast }}>
      {children}

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-4 right-4 left-4 sm:left-auto z-[9999] flex flex-col gap-2.5 sm:max-w-sm sm:w-full pointer-events-none"
        >
          {toasts.map((toast) => {
            const style = VARIANT_STYLES[toast.variant];
            return (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto flex items-start gap-3 rounded-2xl bg-white/95 backdrop-blur-md border ${style.toastBorder} p-3.5 shadow-xl shadow-slate-900/10`}
              >
                <div className={`w-9 h-9 rounded-xl ${style.iconBg} ${style.iconText} flex items-center justify-center shrink-0`}>
                  <VariantIcon variant={toast.variant} className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0 pt-0.5">
                  {toast.title && (
                    <p className="text-sm font-semibold text-slate-900 leading-snug">{toast.title}</p>
                  )}
                  <p className="text-xs text-slate-600 leading-relaxed break-words mt-0.5">{toast.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Tutup notifikasi"
                  className="text-slate-400 hover:text-slate-700 p-1 rounded-lg transition shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Alert & Confirm */}
      {dialog && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          onClick={() => {
            if (dialog.mode === 'confirm' || dialog.mode === 'alert') {
              closeDialog(false);
            }
          }}
        >
          <div
            role={dialog.mode === 'confirm' ? 'alertdialog' : 'dialog'}
            aria-modal="true"
            aria-labelledby="app-dialog-title"
            aria-describedby="app-dialog-desc"
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl shadow-slate-950/20 border border-slate-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div
                  className={`w-12 h-12 rounded-2xl ${visual.iconBg} ${visual.iconText} ring-4 ${visual.ring} flex items-center justify-center shrink-0`}
                >
                  <VariantIcon variant={resolvedVisualVariant} className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0 pt-0.5">
                  <h3 id="app-dialog-title" className="text-base font-bold text-slate-900 leading-snug">
                    {dialog.title}
                  </h3>
                  <p id="app-dialog-desc" className="text-sm text-slate-600 leading-relaxed mt-1.5 break-words">
                    {dialog.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => closeDialog(false)}
                  aria-label="Tutup dialog"
                  className="text-slate-400 hover:text-slate-700 p-1 rounded-lg transition shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 bg-slate-50/80 border-t border-slate-100 px-6 py-4">
              {dialog.mode === 'confirm' && (
                <button
                  type="button"
                  onClick={() => closeDialog(false)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  {dialog.cancelText}
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => closeDialog(true)}
                className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-white text-xs font-semibold shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${confirmButtonClass}`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog harus digunakan di dalam <DialogProvider>.');
  }
  return ctx;
}
