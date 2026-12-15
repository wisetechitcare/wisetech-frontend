import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { getAuth, isSessionDeathResponse, endSessionAndRedirect } from '@/app/modules/auth/core/AuthHelpers';
import { SUPPORT_VIEW_TOKEN_MARKER } from '@services/platformSupport';
import { securityPinBus, isSecurityLockedResponse, SECURITY_AREA_HEADER } from '@utils/securityPinBus';
import { holdSplashDuringRequests } from '@utils/splashGate';

const BASE_URL = import.meta.env.VITE_APP_WISE_TECH_BACKEND || '';

export const apiClient = axios.create({
    // Empty (dev via Vite proxy) must still mean the site root: '' made 'api/x' relative to the
    // current page, e.g. /project/123/api/x, which returns the app's HTML instead of data.
    baseURL: BASE_URL || '/',
    headers: { 'Content-Type': 'application/json' },
    timeout: 30_000,
    // Auth travels in the httpOnly cookie set at login (XSS-safe).
    withCredentials: true,
});

// First, so the startup splash waits for this client's calls too (see utils/splashGate).
holdSplashDuringRequests(apiClient);

// ── Request: legacy Bearer-token fallback ─────────────────────────────────────
// New sessions authenticate via the httpOnly cookie. Sessions persisted by a
// pre-cookie release may still hold a token in localStorage — honor it until
// the user re-logs in.

apiClient.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        const raw = localStorage.getItem('wise_tech_login');
        if (raw) {
            try {
                const parsed = JSON.parse(raw);
                const token = parsed?.token;
                if (typeof token === 'string' && token && token !== SUPPORT_VIEW_TOKEN_MARKER) {
                    config.headers.Authorization = `Bearer ${token}`;
                }
            } catch {
                // malformed storage entry — skip
            }
        }
        // Same protected-tab hint as the global axios (see AuthHelpers.setupAxios).
        const area = securityPinBus.getSnapshot().activeArea;
        if (area) config.headers[SECURITY_AREA_HEADER] = area;
        return config;
    },
    (error) => Promise.reject(error),
);

// ── Response: normalize errors + handle 401 ───────────────────────────────────

apiClient.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
        // Same session policy as the global axios (AuthHelpers.setupAxios):
        // only a session-level 401 from OUR api — never an auth-endpoint 401
        // (wrong password) or a business 401 — ends the session, exactly once.
        if (isSessionDeathResponse(error) && getAuth()) {
            endSessionAndRedirect();
        }
        // Same security-PIN hold-and-replay as the global axios (see AuthHelpers.setupAxios).
        // `skipSecurityPrompt` lets background/decorative callers opt out: a locked area then
        // rejects quietly instead of hijacking an unrelated page with the global PIN dialog.
        const cfg = error.config as (InternalAxiosRequestConfig & { _securityRetried?: boolean; skipSecurityPrompt?: boolean }) | undefined;
        if (cfg && !cfg._securityRetried && !cfg.skipSecurityPrompt && isSecurityLockedResponse(error)) {
            return securityPinBus.waitForUnlock((error.response?.data as any)?.meta?.area, cfg.method).then(() => apiClient({ ...cfg, _securityRetried: true } as InternalAxiosRequestConfig));
        }
        // Unwrap the server error body so callers get a consistent shape — but keep `response`
        // on it. Callers overwhelmingly read `e.response.data.message` (110 sites do), and a
        // bare body has no `response`, so every failure on this client surfaced as the caller's
        // generic fallback and the server's actual reason was thrown away.
        const body = error.response?.data;
        if (body && typeof body === 'object') {
            return Promise.reject(Object.assign(body, { response: error.response }));
        }
        return Promise.reject(error);
    },
);

// ── Typed helper wrappers ─────────────────────────────────────────────────────

export const api = {
    get: <T = any>(url: string, params?: Record<string, any>) =>
        apiClient.get<T>(url, { params }).then((r) => r.data),

    post: <T = any>(url: string, body?: any) =>
        apiClient.post<T>(url, body).then((r) => r.data),

    put: <T = any>(url: string, body?: any) =>
        apiClient.put<T>(url, body).then((r) => r.data),

    patch: <T = any>(url: string, body?: any) =>
        apiClient.patch<T>(url, body).then((r) => r.data),

    delete: <T = any>(url: string, body?: any) =>
        apiClient.delete<T>(url, { data: body }).then((r) => r.data),
};
