import { KeyRound, Shield, Trash2, User as UserIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useToast } from '../components/common/Toast';
import { type AuthUser, useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export function Profile() {
  const { user, updateUser, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  async function handleProfileSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiRequest<AuthUser>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ full_name: fullName }),
      });
      updateUser(updated);
      showToast('Profile updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      showToast('Password updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to change password.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    try {
      await apiRequest('/auth/account', { method: 'DELETE' });
      await logout();
      navigate('/');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete account.', 'error');
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-100">Profile</h1>
        <p className="mt-1 text-xs text-slate-400">Manage your personal account and security.</p>
      </div>

      <div className="flex items-center gap-4 rounded-xl border border-slate-800/80 bg-[#14171d] p-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-500/20 border border-violet-500/30 text-violet-300">
          <UserIcon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-100">{user.full_name || user.email}</p>
          <p className="text-xs text-slate-400">
            {user.email} • Role: {user.role}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleProfileSave}
        className="space-y-4 rounded-xl border border-slate-800/80 bg-[#14171d] p-5"
      >
        <h2 className="font-display text-sm font-semibold text-slate-100">Edit Profile</h2>
        <div>
          <label htmlFor="profile-name" className="block text-xs font-medium text-slate-300">
            Full Name
          </label>
          <input
            id="profile-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-50"
        >
          Save Profile
        </button>
      </form>

      <form
        onSubmit={handlePasswordChange}
        className="space-y-4 rounded-xl border border-slate-800/80 bg-[#14171d] p-5"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-violet-300" />
          <h2 className="font-display text-sm font-semibold text-slate-100">Change Password</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg border border-slate-700 bg-[#0f1115] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          Update Password
        </button>
      </form>

      <div className="rounded-xl border border-rose-500/20 bg-[#14171d] p-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Shield className="h-4 w-4 text-rose-400" />
          <div>
            <p className="text-xs font-semibold text-slate-100">Delete Account</p>
            <p className="text-[11px] text-slate-400">
              Permanently remove your account and all owned projects.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </button>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Account"
        description="This will permanently delete your account and all associated projects. This action cannot be undone."
        onConfirm={handleDeleteAccount}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
