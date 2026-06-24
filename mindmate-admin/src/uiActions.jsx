import React from 'react';

export function ConfirmModal({
  open,
  title = 'Confirm Action',
  message = 'Are you sure you want to continue?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-100 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-base font-extrabold text-slate-800">{title}</h3>
          <p className="mt-1 text-sm text-slate-500 leading-relaxed">{message}</p>
        </div>
        <div className="px-5 py-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <LoadingButton
            type="button"
            loading={loading}
            onClick={onConfirm}
            className={`px-4 py-2.5 rounded-xl text-white text-xs font-bold disabled:opacity-60 ${
              danger ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'
            }`}
          >
            {confirmLabel}
          </LoadingButton>
        </div>
      </div>
    </div>
  );
}

export function LoadingButton({ loading, disabled, children, className = '', ...props }) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={className}
    >
      {loading ? 'Please wait...' : children}
    </button>
  );
}

export function toastSuccess(setter, message) {
  setter?.({ type: 'success', message });
  setTimeout(() => setter?.(null), 3000);
}

export function toastError(setter, message) {
  setter?.({ type: 'error', message });
  setTimeout(() => setter?.(null), 4000);
}
