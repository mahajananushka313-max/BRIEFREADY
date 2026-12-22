import { Loader2, MessageSquarePlus, Send, Sparkles, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  type ChatConversation,
  type ChatMessage,
  chatService,
} from '../../services/chatService';

interface AssistantPanelProps {
  onClose: () => void;
}

const SUGGESTED_PROMPTS = [
  'Summarize the key requirements and gaps',
  'What clarification questions should I ask?',
  'Identify scope risks or missing details',
];

export function AssistantPanel({ onClose }: AssistantPanelProps) {
  const { projectId } = useParams();
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    chatService.listConversations().then(setConversations).catch(() => {});
  }, []);

  async function handleSelectConversation(id: string) {
    if (!id) {
      setConversationId(null);
      setMessages([]);
      return;
    }
    setError(null);
    try {
      const msgs = await chatService.getMessages(id);
      setConversationId(id);
      setMessages(msgs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversation.');
    }
  }

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError(null);
    setInput('');
    try {
      const res = await chatService.send(trimmed, projectId, conversationId || undefined);
      setConversationId(res.conversation_id);
      setMessages(res.messages);
      chatService.listConversations().then(setConversations).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  return (
    <div
      role="dialog"
      aria-label="BriefReady AI Assistant"
      className="fixed bottom-20 right-4 sm:right-6 z-50 flex h-[480px] w-[calc(100vw-2rem)] max-w-sm flex-col rounded-2xl border border-[#A78BFA]/30 bg-[#13151C]/95 backdrop-blur-md shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.09] px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="h-4 w-4 text-[#A78BFA] shrink-0" />
          <div className="min-w-0">
            <span className="font-display text-sm font-semibold text-[#F4F1FA] block leading-none">
              BriefReady AI
            </span>
            <span className="text-[10px] text-[#A4A2AF]">
              {projectId ? 'Project-Aware Mode' : 'General Assistant'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setConversationId(null);
              setMessages([]);
              setError(null);
            }}
            title="New conversation"
            aria-label="New conversation"
            className="rounded-lg p-1.5 text-[#A4A2AF] hover:bg-[#20222D] hover:text-[#F4F1FA]"
          >
            <MessageSquarePlus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close assistant"
            className="rounded-lg p-1.5 text-[#A4A2AF] hover:bg-[#20222D] hover:text-[#F4F1FA]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* History selector */}
      {conversations.length > 0 && (
        <div className="border-b border-white/[0.07] bg-[#0D0E12]/60 px-3 py-1.5">
          <select
            value={conversationId || ''}
            onChange={(e) => handleSelectConversation(e.target.value)}
            aria-label="Conversation history"
            className="w-full rounded bg-transparent text-[11px] text-[#A4A2AF] focus:outline-none"
          >
            <option value="" className="bg-[#13151C]">
              + Start new conversation
            </option>
            {conversations.map((c) => (
              <option key={c.id} value={c.id} className="bg-[#13151C]">
                {c.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {messages.length === 0 ? (
          <div className="space-y-2.5 pt-2">
            <p className="text-xs text-[#A4A2AF]">
              Ask anything about {projectId ? 'this project' : 'your requirements or briefs'}:
            </p>
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => sendMessage(p)}
                className="w-full text-left rounded-lg border border-white/[0.08] bg-[#191B24] px-3 py-2 text-xs text-[#F4F1FA] hover:border-[#A78BFA]/40 hover:bg-[#20222D] transition-colors"
              >
                {p}
              </button>
            ))}
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'ml-6 bg-[#8B5CF6] text-white'
                  : 'mr-6 border border-white/[0.08] bg-[#191B24] text-[#F4F1FA]'
              }`}
            >
              {m.content}
            </div>
          ))
        )}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-[#A78BFA]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Thinking...
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="border-t border-white/[0.09] p-3 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask BriefReady AI..."
          maxLength={4000}
          disabled={sending}
          className="flex-1 rounded-lg border border-white/[0.09] bg-[#0D0E12] px-3 py-2 text-xs text-[#F4F1FA] placeholder-[#A4A2AF]/60 focus:border-[#8B5CF6] focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Send message"
          className="rounded-lg bg-[#8B5CF6] px-3 py-2 text-white hover:bg-[#A78BFA] hover:text-[#0D0E12] disabled:opacity-50 transition-colors"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}
