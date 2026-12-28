import { Loader2, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '../../services/api';

interface VoiceNotePlayerProps {
  noteId: string;
  filename: string;
  initialTimeSeconds?: number;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function VoiceNotePlayer({ noteId, filename, initialTimeSeconds }: VoiceNotePlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setError(null);
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    const token = localStorage.getItem('briefready_token');
    fetch(`${API_BASE_URL}/voice-notes/${noteId}/audio`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Audio recording unavailable.');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load audio.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [noteId]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => setError('Playback failed in this browser.'));
    } else {
      el.pause();
    }
  };

  const replay = () => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    void el.play().catch(() => {});
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-[#4B3041] bg-[#170F15] px-3 py-2 text-xs text-[#E0C9D2]">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E85D87]" />
        Loading audio ({filename})...
      </div>
    );
  }

  if (error || !objectUrl) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
        {error || 'Audio recording unavailable.'}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#4B3041] bg-[#170F15] p-3 space-y-2">
      <audio
        ref={audioRef}
        src={objectUrl}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration || 0);
          if (initialTimeSeconds && initialTimeSeconds > 0) {
            e.currentTarget.currentTime = initialTimeSeconds;
            setCurrentTime(initialTimeSeconds);
          }
        }}
        onError={() => setError('Unsupported or corrupted audio stream.')}
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause' : 'Play'}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E85D87] text-[#20131D] hover:bg-[#FF7FA8] shrink-0"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
        </button>

        <button
          type="button"
          onClick={replay}
          aria-label="Replay from beginning"
          title="Replay"
          className="rounded-lg border border-[#4B3041] bg-[#291923] p-1.5 text-[#E0C9D2] hover:text-[#FFF0F4]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={currentTime}
          aria-label="Seek audio"
          onChange={(e) => {
            const t = Number(e.target.value);
            if (audioRef.current) audioRef.current.currentTime = t;
            setCurrentTime(t);
          }}
          className="flex-1 min-w-[120px] accent-[#E85D87] cursor-pointer"
        />

        <span className="text-[11px] font-mono text-[#E0C9D2] shrink-0">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <Volume2 className="h-3.5 w-3.5 text-[#C4AAB7]" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            aria-label="Volume"
            onChange={(e) => {
              const v = Number(e.target.value);
              if (audioRef.current) audioRef.current.volume = v;
              setVolume(v);
            }}
            className="w-16 accent-[#E85D87] cursor-pointer"
          />
        </div>

        <select
          value={speed}
          aria-label="Playback speed"
          onChange={(e) => {
            const s = Number(e.target.value);
            if (audioRef.current) audioRef.current.playbackRate = s;
            setSpeed(s);
          }}
          className="rounded-lg border border-[#4B3041] bg-[#291923] px-2 py-1 text-[11px] text-[#FFF0F4] focus:outline-none"
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
