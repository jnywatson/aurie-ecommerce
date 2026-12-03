const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

let inMemoryCsrf: string | null = null;
let inMemoryToken: string | null = localStorage.getItem('aurie_auth_token');

export function setAuthSession(token: string | null, csrf?: string | null) {
  inMemoryToken = token;
  if (token) {
    localStorage.setItem('aurie_auth_token', token);
  } else {
    localStorage.removeItem('aurie_auth_token');
  }
  if (csrf !== undefined) {
    inMemoryCsrf = csrf;
  }
}

export function getApiBase(): string {
  return API_BASE;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(status: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { isFormData?: boolean } = {}
): Promise<T> {
  const { isFormData, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders || {});

  if (!isFormData && !headers.has('Content-Type') && rest.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const csrf = inMemoryCsrf || readCookie('aurie_csrf');
  if (csrf && rest.method && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(rest.method.toUpperCase())) {
    headers.set('X-CSRF-Token', csrf);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    // Les données du catalogue et de l'administration doivent toujours refléter
    // les dernières écritures en base, même après un rafraîchissement du navigateur.
    cache: rest.cache ?? 'no-store',
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let payload: { error?: string; code?: string; details?: unknown } = {};
    try {
      payload = await response.json();
    } catch {
      payload = { error: response.statusText || 'Erreur serveur' };
    }
    throw new ApiError(
      response.status,
      payload.error || 'Une erreur est survenue.',
      payload.code,
      payload.details
    );
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return response.json() as Promise<T>;
  }
  return (await response.text()) as unknown as T;
}

export async function downloadAdminFile(path: string, filename: string) {
  const headers = new Headers();
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const response = await fetch(`${API_BASE}${path}`, {
    headers,
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error('Impossible de télécharger le fichier.');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function openAdminHtmlInNewTab(path: string) {
  const headers = new Headers();
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const response = await fetch(`${API_BASE}${path}`, {
    headers,
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error('Impossible d’ouvrir la facture.');
  }
  const html = await response.text();
  const win = window.open('', '_blank');
  if (win) {
    win.document.write(html);
    win.document.close();
  }
}
