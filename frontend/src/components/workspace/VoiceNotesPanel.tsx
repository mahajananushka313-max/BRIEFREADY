import {
  CheckSquare,
  Download,
  FileAudio,
  FileText,
  Globe,
  Loader2,
  Mic,
  Save,
  Send,
  Share2,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { VoiceNotePlayer } from './VoiceNotePlayer';
import {
  type VoiceNote,
  type VoiceNoteDocument,
  voiceNoteService,
} from '../../services/voiceNoteService';

interface VoiceNotesPanelProps {
  projectId: string;
  onSentToAnalysis?: () => void;
}

export function VoiceNotesPanel({ projectId, onSentToAnalysis }: VoiceNotesPanelProps) {
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [docs, setDocs] = useState<VoiceNoteDocument[]>([]);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [transcriptDraft, setTranscriptDraft] = useState('');
  const [docTitleDraft, setDocTitleDraft] = useState('');
  const [docMarkdownDraft, setDocMarkdownDraft] = useState('');
  const [languageDraft, setLanguageDraft] = useState('');
  const [docViewLang, setDocViewLang] = useState('Original');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [nList, dList] = await Promise.all([
        voiceNoteService.listNotes(projectId),
        voiceNoteService.listDocuments(projectId),
      ]);
      setNotes(nList);
      setDocs(dList);
      if (nList.length > 0 && !selectedNoteId) {
        setSelectedNoteId(nList[0].id);
        setTranscriptDraft(nList[0].transcript_text || '');
      }
      if (dList.length > 0 && !selectedDocId) {
        setSelectedDocId(dList[0].id);
        setDocTitleDraft(dList[0].title);
        setDocMarkdownDraft(dList[0].content_markdown);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load voice notes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [projectId]);

  const selectedNote = notes.find((n) => n.id === selectedNoteId) || null;
  const selectedDoc = docs.find((d) => d.id === selectedDocId) || null;

  const handleSelectNote = (note: VoiceNote) => {
    setSelectedNoteId(note.id);
    setTranscriptDraft(note.transcript_text || '');
    setLanguageDraft(note.detected_language || '');
    const linkedDoc = docs.find((d) => d.voice_note_id === note.id);
    if (linkedDoc) {
      setSelectedDocId(linkedDoc.id);
      setDocViewLang('Original');
      setDocTitleDraft(linkedDoc.title);
      setDocMarkdownDraft(linkedDoc.content_markdown);
    }
  };

  const handleUploadFile = async (file: File | null) => {
    if (!file) return;
    setBusy('upload');
    setError(null);
    setFeedback(null);
    try {
      const created = await voiceNoteService.uploadNote(projectId, file);
      setNotes((prev) => [created, ...prev]);
      setSelectedNoteId(created.id);
      setTranscriptDraft('');
      setFeedback(`Uploaded "${created.filename}". Click Transcribe to process audio.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(null);
    }
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], `recording-${Date.now()}.webm`, { type: 'audio/webm' });
        await handleUploadFile(file);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('Microphone access denied or unavailable in this browser.');
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  const handleTranscribe = async (noteId: string) => {
    setBusy('transcribe');
    setError(null);
    setFeedback(null);
    try {
      const updated = await voiceNoteService.transcribe(noteId);
      setNotes((prev) => prev.map((n) => (n.id === noteId ? updated : n)));
      setTranscriptDraft(updated.transcript_text || '');
      setFeedback('Transcription complete. You can edit the transcript or click Generate Notes.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transcription failed.');
    } finally {
      setBusy(null);
    }
  };

  const handleSaveTranscript = async () => {
    if (!selectedNote || !transcriptDraft.trim()) return;
    setBusy('save-transcript');
    setError(null);
    try {
      const updated = await voiceNoteService.updateTranscript(
        selectedNote.id,
        transcriptDraft,
        languageDraft.trim() || undefined
      );
      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      setFeedback('Transcript saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transcript.');
    } finally {
      setBusy(null);
    }
  };

  const handleGenerateNotes = async () => {
    if (!selectedNote) return;
    setBusy('generate');
    setError(null);
    setFeedback(null);
    try {
      const doc = await voiceNoteService.generateNotes(selectedNote.id);
      setDocs((prev) => [doc, ...prev]);
      setSelectedDocId(doc.id);
      setDocTitleDraft(doc.title);
      setDocMarkdownDraft(doc.content_markdown);
      setFeedback('Structured project documentation and tasks generated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate notes.');
    } finally {
      setBusy(null);
    }
  };

  const handleSaveDocument = async () => {
    if (!selectedDoc) return;
    setBusy('save-doc');
    setError(null);
    try {
      const updated = await voiceNoteService.updateDocument(selectedDoc.id, {
        title: docTitleDraft,
        content_markdown: docMarkdownDraft,
      });
      setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setFeedback('Document saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save document.');
    } finally {
      setBusy(null);
    }
  };

  const handleToggleTask = async (taskId: string, current: boolean) => {
    try {
      const updated = await voiceNoteService.updateTask(taskId, { is_completed: !current });
      setDocs((prev) =>
        prev.map((d) => ({
          ...d,
          tasks: d.tasks.map((t) => (t.id === taskId ? updated : t)),
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update task.');
    }
  };

  const handleSendToAnalysis = async () => {
    if (!selectedNote) return;
    setBusy('analysis');
    setError(null);
    try {
      const res = await voiceNoteService.sendToAnalysis(selectedNote.id);
      setFeedback(`Added "${res.filename}" to Project Source Documents for EvidenceTrace & AI Analysis.`);
      onSentToAnalysis?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send transcript to analysis.');
    } finally {
      setBusy(null);
    }
  };

  const handlePublish = async () => {
    if (!selectedDoc) return;
    setBusy('publish');
    setError(null);
    try {
      const res = await voiceNoteService.publishDocument(selectedDoc.id);
      if (res.publish_token) {
        const url = `${window.location.origin}/voice-notes/shared/${res.publish_token}`;
        setShareUrl(url);
        setDocs((prev) => prev.map((d) => (d.id === selectedDoc.id ? { ...d, is_published: true } : d)));
        setFeedback('Read-only share link generated.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish document.');
    } finally {
      setBusy(null);
    }
  };

  const handleRevoke = async () => {
    if (!selectedDoc) return;
    setBusy('revoke');
    setError(null);
    try {
      await voiceNoteService.revokeDocument(selectedDoc.id);
      setShareUrl(null);
      setDocs((prev) => prev.map((d) => (d.id === selectedDoc.id ? { ...d, is_published: false } : d)));
      setFeedback('Published share link revoked.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke link.');
    } finally {
      setBusy(null);
    }
  };

  const handleExportPdf = async () => {
    if (!selectedDoc) return;
    const token = localStorage.getItem('briefready_token');
    const res = await fetch(voiceNoteService.getPdfUrl(selectedDoc.id), {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) {
      setError('Failed to export PDF.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedDoc.title.replace(/[^a-z0-9-_]/gi, '_')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!window.confirm('Delete this voice recording and all generated notes?')) return;
    setBusy('delete');
    setError(null);
    try {
      await voiceNoteService.deleteNote(noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      setDocs((prev) => prev.filter((d) => d.voice_note_id !== noteId));
      if (selectedNoteId === noteId) {
        setSelectedNoteId(null);
        setTranscriptDraft('');
      }
      setFeedback('Voice note deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete voice note.');
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-xs text-[#E0C9D2]">
        <Loader2 className="h-4 w-4 animate-spin text-[#E85D87]" />
        Loading project voice notes...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Upload/Record Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4B3041] bg-[#291923] p-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#FFF0F4]">
            Project Voice Notes & Documentation
          </h2>
          <p className="text-xs text-[#E0C9D2]">
            Upload or record client calls (MP3, M4A, MP4, WAV, WebM), transcribe (EN/HI/Hinglish), and generate structured project notes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.m4a,.mp4,.wav,.webm,audio/*,video/mp4"
            className="hidden"
            onChange={(e) => void handleUploadFile(e.target.files?.[0] || null)}
          />
          <button
            type="button"
            disabled={busy === 'upload'}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#4B3041] bg-[#382131] px-3 py-2 text-xs font-medium text-[#FFF0F4] hover:bg-[#45283A] disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5 text-[#FF7FA8]" />
            Upload Audio
          </button>
          {!recording ? (
            <button
              type="button"
              onClick={() => void startRecording()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E85D87] px-3 py-2 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8]"
            >
              <Mic className="h-3.5 w-3.5" />
              Record Audio
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white animate-pulse"
            >
              <Square className="h-3.5 w-3.5" />
              Stop Recording
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Recordings List */}
        <div className="lg:col-span-4 space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#C4AAB7]">
            Recordings ({notes.length})
          </div>
          {notes.length === 0 ? (
            <div className="rounded-xl border border-[#4B3041] bg-[#20131D] p-5 text-center text-xs text-[#C4AAB7]">
              No voice recordings yet. Upload an audio file or record directly in your browser.
            </div>
          ) : (
            notes.map((n) => (
              <div
                key={n.id}
                onClick={() => handleSelectNote(n)}
                className={`cursor-pointer rounded-xl border p-3 space-y-2 transition ${
                  selectedNoteId === n.id
                    ? 'border-[#E85D87] bg-[#382131]'
                    : 'border-[#4B3041] bg-[#291923] hover:bg-[#301C29]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileAudio className="h-4 w-4 text-[#FF7FA8] shrink-0" />
                    <span className="text-xs font-medium text-[#FFF0F4] truncate">{n.filename}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete voice note"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteNote(n.id);
                    }}
                    className="text-[#C4AAB7] hover:text-rose-400 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#C4AAB7]">
                  <span className="uppercase">{n.status}</span>
                  {n.detected_language && <span>{n.detected_language}</span>}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Right: Transcript + Structured Document Editor */}
        <div className="lg:col-span-8 space-y-4">
          {selectedNote && (
            <div className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#FFF0F4]">{selectedNote.filename}</span>
                  {selectedNote.detected_language && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#4B3041] bg-[#20131D] px-2 py-0.5 text-[10px] text-[#E0C9D2]">
                      <Globe className="h-3 w-3 text-[#FF7FA8]" />
                      {selectedNote.detected_language}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={docViewLang}
                    aria-label="Document language"
                    disabled={busy === 'translate'}
                    onChange={async (e) => {
                      const currentDoc = selectedDoc;
                      if (!currentDoc) return;
                      const lang = e.target.value;
                      setDocViewLang(lang);
                      if (lang === 'Original') {
                        setDocTitleDraft(currentDoc.title);
                        setDocMarkdownDraft(currentDoc.content_markdown);
                        return;
                      }
                      const cached = currentDoc.translations?.[lang];
                      if (cached) {
                        setDocTitleDraft(cached.title);
                        setDocMarkdownDraft(cached.content_markdown);
                        return;
                      }
                      setBusy('translate');
                      setError(null);
                      try {
                        const updated = await voiceNoteService.translateDocument(currentDoc.id, lang);
                        setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
                        const tr = updated.translations?.[lang];
                        if (tr) {
                          setDocTitleDraft(tr.title);
                          setDocMarkdownDraft(tr.content_markdown);
                        }
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Translation failed.');
                        setDocViewLang('Original');
                      } finally {
                        setBusy(null);
                      }
                    }}
                    className="rounded-lg border border-[#4B3041] bg-[#20131D] px-2 py-1.5 text-xs text-[#FFF0F4] focus:outline-none"
                  >
                    <option value="Original">Original ({selectedDoc?.language || 'Spoken'})</option>
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Hinglish">Hinglish</option>
                    <option value="Spanish">Spanish</option>
                    <option value="French">French</option>
                    <option value="German">German</option>
                  </select>
                  <button
                    type="button"
                    disabled={busy === 'transcribe'}
                    onClick={() => void handleTranscribe(selectedNote.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#4B3041] bg-[#382131] px-3 py-1.5 text-xs font-medium text-[#FFF0F4] hover:bg-[#45283A] disabled:opacity-50"
                  >
                    {busy === 'transcribe' && <Loader2 className="h-3 w-3 animate-spin" />}
                    Transcribe
                  </button>
                  <button
                    type="button"
                    disabled={busy === 'generate' || !transcriptDraft.trim()}
                    onClick={() => void handleGenerateNotes()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#E85D87] px-3 py-1.5 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8] disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Generate Notes
                  </button>
                  <button
                    type="button"
                    disabled={busy === 'analysis' || !transcriptDraft.trim()}
                    onClick={() => void handleSendToAnalysis()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#4B3041] bg-[#20131D] px-3 py-1.5 text-xs font-medium text-[#E0C9D2] hover:text-[#FFF0F4] disabled:opacity-50"
                  >
                    <Send className="h-3 w-3 text-[#FF7FA8]" />
                    Send to Analysis
                  </button>
                </div>
              </div>

              <VoiceNotePlayer noteId={selectedNote.id} filename={selectedNote.filename} />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#E0C9D2]">English Transcript (Editable)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={languageDraft}
                      onChange={(e) => setLanguageDraft(e.target.value)}
                      placeholder="Language (e.g. Hindi, Hinglish)"
                      aria-label="Detected language"
                      className="w-40 rounded-lg border border-[#4B3041] bg-[#170F15] px-2 py-1 text-[11px] text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busy === 'save-transcript' || !transcriptDraft.trim()}
                      onClick={() => void handleSaveTranscript()}
                      className="inline-flex items-center gap-1 text-[11px] text-[#FF7FA8] hover:underline disabled:opacity-50"
                    >
                      <Save className="h-3 w-3" /> Save Transcript
                    </button>
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={transcriptDraft}
                  onChange={(e) => setTranscriptDraft(e.target.value)}
                  placeholder="Click Transcribe to generate English text, or paste/edit transcript here..."
                  className="w-full rounded-xl border border-[#4B3041] bg-[#170F15] p-3 text-xs text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
                />
                {selectedNote.original_transcript_text &&
                  selectedNote.original_transcript_text !== selectedNote.transcript_text && (
                    <details className="rounded-xl border border-[#4B3041] bg-[#20131D] p-2.5 text-xs text-[#E0C9D2]">
                      <summary className="cursor-pointer font-medium text-[#FF7FA8]">
                        View Original Spoken Transcript ({selectedNote.detected_language || 'Original'})
                      </summary>
                      <p className="mt-2 whitespace-pre-wrap text-[11px] text-[#E0C9D2]">
                        {selectedNote.original_transcript_text}
                      </p>
                    </details>
                  )}
              </div>
            </div>
          )}

          {selectedDoc && (
            <div className="rounded-2xl border border-[#4B3041] bg-[#291923] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#4B3041] pb-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#FF7FA8]" />
                  <input
                    type="text"
                    value={docTitleDraft}
                    onChange={(e) => setDocTitleDraft(e.target.value)}
                    className="bg-transparent font-display text-sm font-semibold text-[#FFF0F4] focus:outline-none border-b border-transparent focus:border-[#E85D87]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={docViewLang}
                    aria-label="Document language"
                    disabled={busy === 'translate'}
                    onChange={async (e) => {
                      const currentDoc = selectedDoc;
                      if (!currentDoc) return;
                      const lang = e.target.value;
                      setDocViewLang(lang);
                      if (lang === 'Original') {
                        setDocTitleDraft(currentDoc.title);
                        setDocMarkdownDraft(currentDoc.content_markdown);
                        return;
                      }
                      const cached = currentDoc.translations?.[lang];
                      if (cached) {
                        setDocTitleDraft(cached.title);
                        setDocMarkdownDraft(cached.content_markdown);
                        return;
                      }
                      setBusy('translate');
                      setError(null);
                      try {
                        const updated = await voiceNoteService.translateDocument(currentDoc.id, lang);
                        setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
                        const tr = updated.translations?.[lang];
                        if (tr) {
                          setDocTitleDraft(tr.title);
                          setDocMarkdownDraft(tr.content_markdown);
                        }
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Translation failed.');
                        setDocViewLang('Original');
                      } finally {
                        setBusy(null);
                      }
                    }}
                    className="rounded-lg border border-[#4B3041] bg-[#20131D] px-2 py-1.5 text-xs text-[#FFF0F4] focus:outline-none"
                  >
                    <option value="Original">Original ({selectedDoc?.language || 'Spoken'})</option>
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Hinglish">Hinglish</option>
                    <option value="Spanish">Spanish</option>
                    <option value="French">French</option>
                    <option value="German">German</option>
                  </select>
                  <button
                    type="button"
                    disabled={busy === 'save-doc'}
                    onClick={() => void handleSaveDocument()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#4B3041] bg-[#382131] px-2.5 py-1.5 text-xs text-[#FFF0F4] hover:bg-[#45283A]"
                  >
                    <Save className="h-3.5 w-3.5" /> Save
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportPdf()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#4B3041] bg-[#20131D] px-2.5 py-1.5 text-xs text-[#E0C9D2] hover:text-[#FFF0F4]"
                  >
                    <Download className="h-3.5 w-3.5" /> Export PDF
                  </button>
                  {selectedDoc.is_published ? (
                    <button
                      type="button"
                      onClick={() => void handleRevoke()}
                      className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-200 hover:bg-rose-500/20"
                    >
                      Revoke Share
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handlePublish()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#E85D87] px-2.5 py-1.5 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8]"
                    >
                      <Share2 className="h-3.5 w-3.5" /> Publish
                    </button>
                  )}
                </div>
              </div>

              {shareUrl && (
                <div className="rounded-xl border border-[#E85D87]/30 bg-[#170F15] p-2.5 text-xs text-[#E0C9D2] break-all">
                  Read-only share link: <span className="text-[#FFF0F4]">{shareUrl}</span>
                </div>
              )}

              <textarea
                rows={10}
                value={docMarkdownDraft}
                onChange={(e) => setDocMarkdownDraft(e.target.value)}
                className="w-full rounded-xl border border-[#4B3041] bg-[#170F15] p-3 font-mono text-xs text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
              />

              {selectedDoc.tasks.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#4B3041]">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FFF0F4]">
                    <CheckSquare className="h-3.5 w-3.5 text-[#FF7FA8]" />
                    Action Items ({selectedDoc.tasks.filter((t) => t.is_completed).length}/{selectedDoc.tasks.length})
                  </div>
                  {selectedDoc.tasks.map((t) => (
                    <label
                      key={t.id}
                      className="flex items-start gap-2.5 rounded-xl border border-[#4B3041] bg-[#20131D] p-2.5 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={t.is_completed}
                        onChange={() => void handleToggleTask(t.id, t.is_completed)}
                        className="mt-0.5 accent-[#E85D87]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className={`text-xs font-medium ${t.is_completed ? 'line-through text-[#C4AAB7]' : 'text-[#FFF0F4]'}`}>
                          {t.title}
                        </div>
                        {t.transcript_reference && (
                          <div className="text-[10px] text-[#C4AAB7] mt-0.5">
                            Ref: &ldquo;{t.transcript_reference}&rdquo;
                          </div>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
