import {
  CheckCircle2,
  Cpu,
  Info,
  KeyRound,
  Loader2,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { StatusBadge } from '../components/common/StatusBadge';
import { useToast } from '../components/common/Toast';
import { useAuth } from '../context/AuthContext';
import { settingsService } from '../services/settingsService';
import type { AppSettings, ConnectionTestResponse } from '../types';

type SettingsSection = 'general' | 'ai' | 'processing' | 'security' | 'about';

const SECTIONS: Array<{ key: SettingsSection; label: string; icon: typeof Cpu }> = [
  { key: 'general', label: 'General', icon: Sliders },
  { key: 'ai', label: 'AI Configuration', icon: Cpu },
  { key: 'processing', label: 'Processing Preferences', icon: Sparkles },
  { key: 'security', label: 'Security', icon: Shield },
  { key: 'about', label: 'About', icon: Info },
];

export function Settings() {
  const { showToast } = useToast();
  const { user, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [section, setSection] = useState<SettingsSection>('ai');
  const [cfg, setCfg] = useState<AppSettings | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [pendingMode, setPendingMode] = useState<'demo' | 'live' | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.role !== 'ADMIN') {
      setLoading(false);
      return;
    }
    setLoading(true);
    settingsService
      .get()
      .then(setCfg)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load settings.'))
      .finally(() => setLoading(false));
  }, [user]);

  async function handleAdminLogin(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    try {
      await login(email, password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  }

  async function confirmModeSwitch() {
    if (!pendingMode) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await settingsService.update({ ai_mode: pendingMode });
      setCfg(updated);
      showToast(
        `Switched to ${updated.ai_mode === 'live' ? 'Live AI Mode' : 'Demo Mode'}.`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to switch mode.', 'error');
    } finally {
      setSaving(false);
      setPendingMode(null);
    }
  }

  async function handleModelChange(model: string) {
    setSaving(true);
    try {
      const updated = await settingsService.update({ gemini_model: model });
      setCfg(updated);
      showToast(`Model updated to ${updated.gemini_model}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update model.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveApiKey() {
    if (!apiKeyInput.trim()) return;
    setSaving(true);
    try {
      const updated = await settingsService.update({ api_key: apiKeyInput.trim() });
      setCfg(updated);
      setApiKeyInput('');
      setTestResult(null);
      showToast('Gemini API key saved securely on the backend.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save API key.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleClearApiKey() {
    setSaving(true);
    try {
      const updated = await settingsService.update({ clear_api_key: true });
      setCfg(updated);
      setTestResult(null);
      showToast('API key removed. Switched to Demo Mode if Live AI was active.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove API key.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await settingsService.testConnection();
      setTestResult(res);
      showToast(res.success ? 'Gemini connection verified.' : res.message, res.success ? 'success' : 'error');
    } catch (err) {
      setTestResult({
        success: false,
        model: cfg?.gemini_model || 'gemini-3.5-flash-lite',
        message: err instanceof Error ? err.message : 'Connection test failed.',
      });
    } finally {
      setTesting(false);
    }
  }

  async function handleTogglePreference(
    key: 'auto_extract_deliverables' | 'strict_evidence_offsets',
    value: boolean
  ) {
    try {
      const updated = await settingsService.update({ [key]: value });
      setCfg(updated);
      showToast('Preference saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save preference.', 'error');
    }
  }

  if (loading) return <div className="text-sm text-slate-400">Loading settings...</div>;

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-md space-y-5 py-8">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-100">
            Administrator Access Required
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {user
              ? `Signed in as ${user.email} (${user.role}). Only ADMIN accounts can access AI Configuration and API Key Management.`
              : 'Sign in with an administrator account to manage AI configuration and API keys.'}
          </p>
        </div>

        {authError && <ErrorBanner message={authError} onDismiss={() => setAuthError(null)} />}

        {!user && (
          <form
            onSubmit={handleAdminLogin}
            className="space-y-4 rounded-xl border border-slate-800/80 bg-[#14171d] p-6"
          >
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-slate-300">
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="admin-pw" className="block text-xs font-medium text-slate-300">
                Password
              </label>
              <input
                id="admin-pw"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500"
            >
              Sign In
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-100">Settings</h1>
        <p className="mt-1 text-xs text-slate-400">
          Manage AI operating mode, Gemini credentials, and workspace preferences.
        </p>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <nav aria-label="Settings sections" className="lg:col-span-3 space-y-1">
          {SECTIONS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                section === key
                  ? 'bg-violet-500/15 text-violet-200 border border-violet-500/25'
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </button>
          ))}
        </nav>

        <div className="lg:col-span-9 space-y-5">
          {section === 'general' && cfg && (
            <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-6 space-y-3">
              <h2 className="font-display text-base font-semibold text-slate-100">General</h2>
              <p className="text-xs text-slate-400">
                BriefReady workspace environment and active configuration status.
              </p>
              <div className="pt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#0f1115] p-3.5">
                  <span className="text-slate-400 block">Active AI Mode</span>
                  <span className="mt-1 inline-block font-semibold text-slate-100 capitalize">
                    {cfg.ai_mode === 'live' ? 'Live AI Mode' : 'Demo Mode'}
                  </span>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0f1115] p-3.5">
                  <span className="text-slate-400 block">Configured Model</span>
                  <span className="mt-1 inline-block font-mono text-violet-300">
                    {cfg.gemini_model}
                  </span>
                </div>
              </div>
            </div>
          )}

          {section === 'ai' && cfg && (
            <div className="space-y-5">
              {/* Operating Mode */}
              <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-100">
                      AI Operating Mode
                    </h2>
                    <p className="text-xs text-slate-400">
                      Choose between deterministic Demo Mode and Live Gemini AI execution.
                    </p>
                  </div>
                  <StatusBadge status={cfg.live_ai_ready ? 'gemini' : 'demo'} />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      if (cfg.ai_mode !== 'demo') setPendingMode('demo');
                    }}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      cfg.ai_mode === 'demo'
                        ? 'border-violet-500/50 bg-violet-500/10'
                        : 'border-slate-800 bg-[#0f1115] hover:border-slate-700'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-100">Demo Mode</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Deterministic sample extraction without external API calls.
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      if (cfg.ai_mode !== 'live') setPendingMode('live');
                    }}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      cfg.live_ai_ready
                        ? 'border-sky-500/50 bg-sky-500/10'
                        : 'border-slate-800 bg-[#0f1115] hover:border-slate-700'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-100">Live AI Mode</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Uses your backend-stored Gemini API key for real analysis.
                    </p>
                  </button>
                </div>
              </div>

              {/* Provider & Model */}
              <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-6 space-y-4">
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Provider & Model Selection
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-300">AI Provider</label>
                    <select
                      value={cfg.ai_provider}
                      disabled
                      className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-xs text-slate-300"
                    >
                      <option value="google_gemini">Google Gemini</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="gemini-model" className="block text-xs font-medium text-slate-300">
                      Gemini Model
                    </label>
                    <select
                      id="gemini-model"
                      value={cfg.gemini_model}
                      disabled={saving}
                      onChange={(e) => handleModelChange(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
                    >
                      {cfg.supported_models.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* API Key Management & Connection Test */}
              <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-violet-300" />
                    <h2 className="font-display text-base font-semibold text-slate-100">
                      API Key Management
                    </h2>
                  </div>
                  {cfg.has_api_key && (
                    <span className="font-mono text-xs text-emerald-300">
                      Stored: {cfg.masked_api_key}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-400">
                  Credentials are stored exclusively on the backend and never exposed to the browser.
                </p>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder={cfg.has_api_key ? 'Enter new key to replace...' : 'Paste Gemini API key...'}
                    aria-label="Gemini API key"
                    className="flex-1 rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={saving || !apiKeyInput.trim()}
                    onClick={handleSaveApiKey}
                    className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-50"
                  >
                    Save Key
                  </button>
                  {cfg.has_api_key && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleClearApiKey}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={testing}
                    onClick={handleTestConnection}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0f1115] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                  >
                    {testing && <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-300" />}
                    Test Connection
                  </button>

                  {testResult && (
                    <div
                      className={`flex items-center gap-2 text-xs ${
                        testResult.success ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {testResult.success ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0" />
                      )}
                      <span>{testResult.message}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {section === 'processing' && cfg && (
            <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-100">
                Processing Preferences
              </h2>
              <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0f1115] p-3.5 cursor-pointer">
                <div>
                  <span className="text-xs font-medium text-slate-100 block">
                    Auto-extract deliverables
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Include suggested deliverables during requirement analysis.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={cfg.auto_extract_deliverables}
                  onChange={(e) =>
                    handleTogglePreference('auto_extract_deliverables', e.target.checked)
                  }
                  className="h-4 w-4 accent-violet-500"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0f1115] p-3.5 cursor-pointer">
                <div>
                  <span className="text-xs font-medium text-slate-100 block">
                    Strict evidence offset verification
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Reject any quotation that does not match exact source document offsets.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={cfg.strict_evidence_offsets}
                  onChange={(e) =>
                    handleTogglePreference('strict_evidence_offsets', e.target.checked)
                  }
                  className="h-4 w-4 accent-violet-500"
                />
              </label>
            </div>
          )}

          {section === 'security' && (
            <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-6 space-y-2.5 text-xs text-slate-400">
              <h2 className="font-display text-base font-semibold text-slate-100">Security</h2>
              <p>• API keys are stored server-side and never returned in API responses.</p>
              <p>• Uploaded files are validated for extension, size (max 10 MB), and SHA-256 checksum.</p>
              <p>• SQLite foreign-key constraints are enforced on every connection.</p>
            </div>
          )}

          {section === 'about' && (
            <div className="rounded-xl border border-slate-800/80 bg-[#14171d] p-6 space-y-2 text-xs text-slate-400">
              <h2 className="font-display text-base font-semibold text-slate-100">About BriefReady</h2>
              <p>From scattered conversations to structured clarity.</p>
              <p>FastAPI + SQLAlchemy + React + Google Gemini AI.</p>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingMode)}
        title={`Switch to ${pendingMode === 'live' ? 'Live AI Mode' : 'Demo Mode'}?`}
        description={
          pendingMode === 'live'
            ? 'Subsequent analysis runs will use your backend-configured Gemini API key and incur API usage.'
            : 'Subsequent analysis runs will use deterministic Demo Mode without calling Gemini.'
        }
        confirmLabel="Confirm Switch"
        onConfirm={confirmModeSwitch}
        onCancel={() => setPendingMode(null)}
      />
    </div>
  );
}
