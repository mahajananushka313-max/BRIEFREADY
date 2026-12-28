export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

async function parseError(response: Response): Promise<string> {
  if (response.status === 429) {
    return 'Too many attempts made. Please wait a few minutes before trying again.';
  }
  try {
    const data = await response.json();
    if (typeof data?.detail === 'string') return data.detail;
  } catch {
    // ignore JSON parse errors
  }
  return `Request failed (${response.status} ${response.statusText})`;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    if (response.status === 401 && authToken) {
      authToken = null;
      localStorage.removeItem('briefready_token');
      sessionStorage.removeItem('briefready_token');
      window.dispatchEvent(new Event('briefready:unauthorized'));
    }
    throw new Error(await parseError(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function apiUpload<T>(endpoint: string, file: File): Promise<T> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    body: formData,
  });

  if (!response.ok) {
    if (response.status === 401 && authToken) {
      authToken = null;
      localStorage.removeItem('briefready_token');
      sessionStorage.removeItem('briefready_token');
      window.dispatchEvent(new Event('briefready:unauthorized'));
    }
    throw new Error(await parseError(response));
  }

  return response.json() as Promise<T>;
}
