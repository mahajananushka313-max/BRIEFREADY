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
        className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-[#E85D87]/40 bg-[#E85D87] text-[#FFF0F4] shadow-lg shadow-[#E85D87]/25 hover:bg-[#E85D87] hover:text-[#170F15] transition-all focus:outline-none focus:ring-2 focus:ring-[#E85D87]"
      >
        <Sparkles className="h-5 w-5" />
      </button>
    </>
  );
}
