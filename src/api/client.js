import { camelToSnake, snakeToCamel, toCamelKey } from './mapper.js';

const DEFAULT_TIMEOUT_MS = 10_000;

let authTokenProvider = () => null;

/** Register a function returning the current JWT access token (or null). */
export function setAuthTokenProvider(fn) {
  authTokenProvider = typeof fn === 'function' ? fn : () => null;
}

export function getApiBaseUrl() {
  const configured = import.meta.env?.VITE_API_BASE_URL;
  return (configured || 'http://localhost:8001').replace(/\/+$/, '');
}

export class ApiError extends Error {
  constructor(answer) {
    super(answer?.body?.message || answer?.body?.detail || answer?.body?.title || 'Request failed');
    this.name = 'ApiError';
    this.status = answer?.status ?? 0;
    this.networkError = Boolean(answer?.networkError);
    this.body = answer?.body ?? {};
    this.headers = answer?.headers ?? {};
  }
}

function normalizeErrorBody(rawBody, status) {
  const mapped = rawBody && typeof rawBody === 'object' ? snakeToCamel(rawBody) : {};
  const rawFieldErrors = Array.isArray(mapped.fieldErrors)
    ? mapped.fieldErrors
    : Array.isArray(mapped.errors)
      ? mapped.errors
      : [];
  const fieldErrors = rawFieldErrors.map((e) => ({
    field: typeof e?.field === 'string' ? toCamelKey(e.field) : '',
    message: e?.message || 'Invalid value',
  }));
  const type = mapped.type || '/errors/http';
  const code = mapped.code || (type.startsWith('/errors/') ? type.slice('/errors/'.length) : 'error');
  const detail = mapped.detail || mapped.message || `Request failed with status ${status}`;
  return {
    ...mapped,
    type,
    code,
    title: mapped.title || 'Request failed',
    status: mapped.status ?? status,
    detail,
    message: mapped.message || detail,
    fieldErrors,
    errors: fieldErrors,
  };
}

function combineSignals(externalSignal, timeoutMs) {
  const controller = new AbortController();
  let timedOut = false;
  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort(new DOMException('Request timed out', 'TimeoutError'));
        }, timeoutMs)
      : null;

  const onExternalAbort = () => controller.abort(externalSignal.reason);
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort(externalSignal.reason);
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  return {
    signal: controller.signal,
    wasTimedOut: () => timedOut,
    cleanup: () => {
      if (timer) clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
    },
  };
}

/**
 * Execute an HTTP request against the TableTurn Python API.
 * Always resolves to `{ status, ok, networkError, headers, body }` so callers can handle
 * domain refusals cleanly without uncaught throws, or pass to `unwrap()` for TanStack Query.
 */
const SUPPORTS_FETCH_SIGNAL = (() => {
  try {
    const c = new AbortController();
    new Request('http://localhost/', { signal: c.signal });
    return true;
  } catch {
    return false;
  }
})();

export async function request(
  method,
  path,
  { body, signal, timeoutMs = DEFAULT_TIMEOUT_MS, headers = {} } = {},
) {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const reqHeaders = { Accept: 'application/json', ...headers };
  const token = authTokenProvider();
  if (token) reqHeaders.Authorization = `Bearer ${token}`;

  let serializedBody;
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
    serializedBody = JSON.stringify(camelToSnake(body));
  }

  const { signal: combinedSignal, wasTimedOut, cleanup } = combineSignals(signal, timeoutMs);
  let timerId = null;

  try {
    const fetchOpts = {
      method,
      headers: reqHeaders,
      body: serializedBody,
      ...(SUPPORTS_FETCH_SIGNAL ? { signal: combinedSignal } : {}),
    };
    const fetchPromise = fetch(url, fetchOpts);
    const res = SUPPORTS_FETCH_SIGNAL
      ? await fetchPromise
      : await Promise.race([
          fetchPromise,
          new Promise((_, reject) => {
            if (timeoutMs > 0) {
              timerId = setTimeout(
                () => reject(new DOMException('Request timed out', 'TimeoutError')),
                timeoutMs,
              );
            }
          }),
        ]);

    const text = await res.text();
    let parsed = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { detail: text };
      }
    }

    const resHeaders = {
      location: res.headers.get('location'),
      requestId: res.headers.get('x-request-id'),
    };

    if (res.ok) {
      return {
        status: res.status,
        ok: true,
        networkError: false,
        headers: resHeaders,
        body: snakeToCamel(parsed),
      };
    }

    return {
      status: res.status,
      ok: false,
      networkError: false,
      headers: resHeaders,
      body: normalizeErrorBody(parsed, res.status),
    };
  } catch (err) {
    if (err?.name === 'AbortError' && !wasTimedOut()) {
      throw err;
    }
    const timedOut = wasTimedOut() || err?.name === 'TimeoutError';
    const detail = timedOut
      ? 'The TableTurn server took too long to respond. Please try again.'
      : 'Could not reach the TableTurn server. Check that the backend is running and try again.';
    return {
      status: 0,
      ok: false,
      networkError: true,
      headers: {},
      body: {
        type: '/errors/network',
        code: timedOut ? 'timeout' : 'network-unreachable',
        title: timedOut ? 'Request timed out' : 'Backend unreachable',
        status: 0,
        detail,
        message: detail,
        fieldErrors: [],
        errors: [],
      },
    };
  } finally {
    if (timerId) clearTimeout(timerId);
    cleanup();
  }
}

export function unwrap(answer) {
  if (answer.ok) return answer.body;
  throw new ApiError(answer);
}

export const api = {
  get: (path, opts) => request('GET', path, opts),
  post: (path, body, opts) => request('POST', path, { ...opts, body }),
  patch: (path, body, opts) => request('PATCH', path, { ...opts, body }),
  del: (path, opts) => request('DELETE', path, opts),
};
