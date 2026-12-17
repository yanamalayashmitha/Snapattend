import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<{ token: string; user?: any } | null> | null = null;

type AuthRefreshCallback = (token: string, user?: any) => void;
type AuthExpiredCallback = () => void;

let onTokenRefreshed: AuthRefreshCallback | null = null;
let onSessionExpired: AuthExpiredCallback | null = null;

export function setClientAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getClientAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function registerAuthHandlers(handlers: {
  onTokenRefreshed?: AuthRefreshCallback;
  onSessionExpired?: AuthExpiredCallback;
}) {
  onTokenRefreshed = handlers.onTokenRefreshed || null;
  onSessionExpired = handlers.onSessionExpired || null;
}

const client = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

const AUTH_EXEMPT_PATHS = [
  '/auth/session',
  '/auth/refresh',
  '/auth/logout',
  '/admin/login',
  '/teacher/login',
  '/teacher/verify-credentials',
  '/students/login',
  '/students/register',
  '/teacher/register',
  '/teachers/register',
];

function isAuthExemptUrl(url?: string): boolean {
  if (!url) return false;
  return AUTH_EXEMPT_PATHS.some((p) => url.includes(p));
}

// Inject short-lived in-memory access token alongside HttpOnly cookies
client.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (inMemoryAccessToken && config.headers) {
      config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Automatically refresh expired access tokens using HttpOnly refresh cookie & retry once
client.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthExemptUrl(originalRequest.url)
    ) {
      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(
              '/api/auth/refresh',
              {},
              {
                withCredentials: true,
                headers: {
                  'Content-Type': 'application/json',
                  'X-Requested-With': 'XMLHttpRequest',
                },
              }
            )
            .then((res) => {
              const { token, user } = res.data || {};
              if (token) {
                inMemoryAccessToken = token;
                onTokenRefreshed?.(token, user);
                return { token, user };
              }
              return null;
            })
            .catch(() => null)
            .finally(() => {
              refreshPromise = null;
            });
        }

        const refreshed = await refreshPromise;
        if (refreshed?.token) {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${refreshed.token}`;
          }
          return client(originalRequest);
        }
      } catch {
        // Fall through to session expiration handler
      }

      inMemoryAccessToken = null;
      onSessionExpired?.();
    }

    return Promise.reject(error);
  }
);

export default client;
