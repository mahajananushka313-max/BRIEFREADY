import { AlertCircle } from 'lucide-react';

interface ErrorBannerProps {
  message: string;
  onDismiss?: () => void;
}

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-xl border border-[#FF7185]/45 bg-[#FF7185]/12 px-4 py-3 text-sm text-[#FFF0F4]"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0 text-[#FF7185]" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium text-[#FF7185] hover:text-[#FFF0F4]"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
