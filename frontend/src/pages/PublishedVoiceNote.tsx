import { CheckSquare, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { type PublicVoiceNoteDocument, voiceNoteService } from '../services/voiceNoteService';

export function PublishedVoiceNote() {
  const { token } = useParams<{ token: string }>();
  const [doc, setDoc] = useState<PublicVoiceNoteDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    voiceNoteService
      .getPublicDocument(token)
      .then(setDoc)
      .catch((err) => setError(err instanceof Error ? err.message : 'Document unavailable.'))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#170F15] flex items-center justify-center text-[#E0C9D2] text-sm gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-[#E85D87]" /> Loading published notes...
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="min-h-screen bg-[#170F15] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#4B3041] bg-[#291923] p-6 text-center space-y-2">
          <h1 className="font-display text-lg font-semibold text-[#FFF0F4]">Document Unavailable</h1>
          <p className="text-xs text-[#E0C9D2]">{error || 'This share link is invalid or has been revoked.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#170F15] text-[#FFF0F4] py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b border-[#4B3041] pb-4">
          <BrandLogo />
          <span className="rounded-full border border-[#4B3041] bg-[#291923] px-3 py-1 text-[11px] text-[#E0C9D2]">
            Read-Only Voice Notes
          </span>
        </div>
        <div className="rounded-2xl border border-[#4B3041] bg-[#291923] p-6 space-y-4">
          <h1 className="font-display text-xl font-bold text-[#FFF0F4]">{doc.title}</h1>
          <pre className="whitespace-pre-wrap font-sans text-sm text-[#E0C9D2] leading-relaxed">
            {doc.content_markdown}
          </pre>
          {doc.tasks.length > 0 && (
            <div className="space-y-2 pt-4 border-t border-[#4B3041]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FFF0F4]">
                <CheckSquare className="h-3.5 w-3.5 text-[#FF7FA8]" /> Action Items
              </div>
              {doc.tasks.map((t) => (
                <div key={t.id} className="text-xs text-[#E0C9D2]">
                  {t.is_completed ? '☑' : '☐'} {t.title}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
