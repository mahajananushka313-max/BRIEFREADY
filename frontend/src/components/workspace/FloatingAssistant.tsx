import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { AssistantPanel } from './AssistantPanel';

export function FloatingAssistant() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {open && <AssistantPanel onClose={() => setOpen(false)} />}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Close AI Assistant' : 'Open AI Assistant'}
        aria-expanded={open}
        className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-[#A78BFA]/40 bg-[#8B5CF6] text-white shadow-lg shadow-[#8B5CF6]/25 hover:bg-[#A78BFA] hover:text-[#0D0E12] transition-all focus:outline-none focus:ring-2 focus:ring-[#A78BFA]"
      >
        <Sparkles className="h-5 w-5" />
      </button>
    </>
  );
}
