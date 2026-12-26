import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest } from '../../services/api';

interface NotificationItem {
  id: string;
  project_id: string;
  event_type: string;
  title: string;
  description: string | null;
  is_read: boolean;
  created_at: string;
}

export function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ unread_count: number; items: NotificationItem[] }>('/notifications?limit=20');
      setUnreadCount(res.unread_count);
      setItems(res.items);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const markAllRead = async () => {
    if (mutating) return;
    setMutating(true);
    setError(null);
    try {
      await apiRequest('/notifications/read-all', { method: 'POST' });
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to mark notifications as read.');
    } finally {
      setMutating(false);
    }
  };

  const markRead = async (n: NotificationItem) => {
    if (mutating) return;
    setMutating(true);
    setError(null);
    try {
      if (!n.is_read) {
        await apiRequest(`/notifications/${n.id}/read`, { method: 'PATCH' });
      }
      setOpen(false);
      navigate(`/projects/${n.project_id}`);
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to mark notification as read.');
    } finally {
      setMutating(false);
    }
  };

  const remove = async (id: string) => {
    if (mutating) return;
    setMutating(true);
    setError(null);
    try {
      await apiRequest(`/notifications/${id}`, { method: 'DELETE' });
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to delete notification.');
    } finally {
      setMutating(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-lg border border-[#4B3041] bg-[#291923] text-[#E0C9D2] hover:text-[#FFF0F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D87] transition"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#E85D87] text-[10px] font-bold text-[#FFF0F4] flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-4 top-14 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-96 rounded-2xl border border-[#4B3041] bg-[#20131D] shadow-2xl p-3 z-50 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-[#FFF0F4]">
              Notifications ({unreadCount} unread)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 text-[11px] text-[#E85D87] hover:text-[#FFF0F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D87] rounded px-1"
              >
                <CheckCheck className="w-3 h-3" /> Mark all read
              </button>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-6 text-xs text-[#E0C9D2] gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E85D87]" />
              Loading notifications...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 flex items-center justify-between">
              <span>{error}</span>
              <button type="button" onClick={() => void load()} className="underline">
                Retry
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-6 px-3 text-center space-y-1">
              <Sparkles className="w-5 h-5 text-[#E85D87] mx-auto" />
              <p className="text-xs text-[#E0C9D2]">You&apos;re all caught up. Enjoy the clarity ✨</p>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-80 overflow-y-auto pr-0.5">
              {items.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-2.5 flex items-start justify-between gap-2 transition ${
                    n.is_read
                      ? 'border-white/5 bg-[#291923]/60'
                      : 'border-[#E85D87]/30 bg-[#382131]/80'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void markRead(n)}
                    className="text-left flex-1 focus-visible:outline-none"
                  >
                    <div className="flex items-center gap-1.5">
                      {!n.is_read && <span className="w-1.5 h-1.5 rounded-full bg-[#382131] shrink-0" />}
                      <span className="text-xs font-medium text-[#FFF0F4]">{n.title}</span>
                    </div>
                    {n.description && (
                      <div className="text-[11px] text-[#E0C9D2] mt-0.5">{n.description}</div>
                    )}
                    <div className="text-[10px] text-[#C4AAB7] mt-1">
                      {new Date(n.created_at).toLocaleString()}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label="Delete notification"
                    onClick={() => void remove(n.id)}
                    className="text-[#C4AAB7] hover:text-rose-400 shrink-0 p-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
