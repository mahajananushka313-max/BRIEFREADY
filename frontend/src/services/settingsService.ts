import type { AppSettings, ConnectionTestResponse, SettingsUpdate } from '../types';
import { apiRequest } from './api';

export const settingsService = {
  get: () => apiRequest<AppSettings>('/settings'),
  update: (payload: SettingsUpdate) =>
    apiRequest<AppSettings>('/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  testConnection: () =>
    apiRequest<ConnectionTestResponse>('/settings/test-connection', {
      method: 'POST',
    }),
};
