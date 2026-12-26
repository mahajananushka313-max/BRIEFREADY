import { useEffect, useState } from 'react';
import { Loader2, MessageSquarePlus, Upload } from 'lucide-react';
import { meetingService, type MeetingTranscriptItem } from '../../services/meetingService';

export function MeetingImportPanel({ projectId }: { projectId: string }) {
  const [meetings, setMeetings] = useState<MeetingTranscriptItem[]>([]);
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const res = await meetingService.list(projectId);
      setMeetings(res);
    } catch {
      setMeetings([]);
    }
  };

  useEffect(() => {
    void load();
  }, [projectId]);

  const handleImport = async () => {
    if (!title.trim() || !rawText.trim()) return;
    setBusy(true);
    try {
      await meetingService.importTranscript(projectId, {
        title: title.trim(),
        raw_text: rawText.trim(),
      });
      setTitle('');
      setRawText('');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleReview = async (id: string, status: 'accepted' | 'rejected' | 'clarification') => {
    setBusy(true);
    try {
      await meetingService.reviewExtraction(id, { review_status: status });
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Smart Meeting Import" className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-5 space-y-4">
      <div>
        <h3 className="text-base font-semibold text-[#FFF0F4] flex items-center gap-2">
          <MessageSquarePlus className="w-4 h-4 text-[#E85D87]" />
          Smart Meeting Import
        </h3>
        <p className="text-xs text-[#E0C9D2]">
          Paste meeting transcripts with speaker labels (e.g. "Client: We need offline support.") to extract and reconcile items.
        </p>
      </div>

      <div className="space-y-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Meeting title (e.g. Kickoff Call)"
          className="w-full rounded-lg bg-[#170F15] border border-[#4B3041] px-3 py-2 text-xs text-[#FFF0F4]"
        />
        <textarea
          rows={3}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Client: We need offline support.&#10;Developer: Current system requires cloud sync."
          className="w-full rounded-lg bg-[#170F15] border border-[#4B3041] p-3 text-xs text-[#FFF0F4]"
        />
        <button
          type="button"
          disabled={busy || !title.trim() || !rawText.trim()}
          onClick={() => void handleImport()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#E85D87] hover:bg-[#FF7FA8] disabled:opacity-50 text-xs font-medium text-[#20131D]"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          Import & Extract Transcript
        </button>
      </div>

      {meetings.length === 0 ? (
        <p className="text-xs text-[#E0C9D2] pt-2 border-t border-[#4B3041]">
          Your project is getting clearer — paste a transcript above to extract decisions, risks, and requirements.
        </p>
      ) : (
        <div className="space-y-3 pt-3 border-t border-[#4B3041]">
          {meetings.map((m) => (
            <div key={m.id} className="rounded-xl border border-[#4B3041] bg-[#291923] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#FFF0F4]">{m.title}</span>
                <span className="text-[#E0C9D2]">
                  {m.speaker_count} speaker(s) · {m.extractions.length} item(s)
                </span>
              </div>
              <div className="space-y-2">
                {m.extractions.map((ex) => (
                  <div key={ex.id} className="rounded-lg border border-white/5 bg-[#170F15] p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        {ex.speaker && (
                          <span className="px-1.5 py-0.5 rounded bg-[#382131] text-[#FF7FA8]">{ex.speaker}</span>
                        )}
                        <span className="px-1.5 py-0.5 rounded bg-[#20131D] text-[#E0C9D2]">{ex.category}</span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">{ex.reconciliation_status}</span>
                        <span className="text-[#E0C9D2]">[{ex.review_status}]</span>
                      </div>
                      <div className="text-xs text-[#FFF0F4]">{ex.statement}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
                      <button
                        type="button"
                        onClick={() => void handleReview(ex.id, 'accepted')}
                        className="px-2 py-1 rounded bg-emerald-600/20 text-emerald-300"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReview(ex.id, 'clarification')}
                        className="px-2 py-1 rounded bg-amber-600/20 text-amber-300"
                      >
                        Clarify
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReview(ex.id, 'rejected')}
                        className="px-2 py-1 rounded bg-rose-600/20 text-rose-300"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
