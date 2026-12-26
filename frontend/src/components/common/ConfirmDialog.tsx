import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#4B3041] bg-[#291923] p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-[#FF7185]/15 p-2 text-[#FF7185]">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-[#FFF0F4]">{title}</h3>
            <p className="mt-1 text-xs text-[#E0C9D2]">{description}</p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#4B3041] bg-[#382131] px-3.5 py-1.5 text-xs font-medium text-[#FFF0F4] hover:bg-[#45283A] transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-[#FF7185] px-3.5 py-1.5 text-xs font-semibold text-[#20131D] hover:bg-[#FF8FA0] transition"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
