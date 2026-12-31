import { LambHttpError, NetworkError, RateLimitError, SessionExpiredError } from './errors';

export interface LambRequestOptions {
  method?: 'GET' | 'POST';
  body?: BodyInit;
  /** Sent as a JSON body, instead of `body`. */
  json?: unknown;
  /** Bearer token; a 401 then means the session expired */
  token?: string;
  /** Cancels the request, and the reading of its answer. */
  signal?: AbortSignal;
  /** Fallback message when the server gives none */
  errorMessage: string;
}

/**
 * The `{ success, data, error }` envelope returned by some Creator Interface endpoints.
 * Others return their JSON as is and report errors as HTTP errors with `{ detail }`.
 */
interface LambEnvelope<T> {
  success?: boolean;
  data?: T;
  error?: string;
  detail?: string;
}

/**
 * Calls a Creator Interface endpoint that wraps its result in a `{ success, data, error }`
 * envelope (e.g. `/creator/login`, `/creator/me`).
 * @returns The `data` field of the response.
 */
export async function lambRequest<T>(url: string, options: LambRequestOptions): Promise<T> {
  const { response, payload } = await send<LambEnvelope<T>>(url, options);
  if (!response.ok || !payload.success) {
    throw new Error(payload.error || payload.detail || options.errorMessage);
  }
  return payload.data as T;
}

/**
 * Calls a Creator Interface endpoint that returns its JSON directly
 * (e.g. `/creator/assistant/get_assistants`, `/creator/libraries`).
 * @returns The whole response body.
 */
export async function lambJson<T>(url: string, options: LambRequestOptions): Promise<T> {
  const { response, payload } = await send<T & { detail?: unknown }>(url, options);
  if (!response.ok) throw httpError(response, payload, options);
  return payload as T;
}

/**
 * Calls an endpoint whose answer is read as it arrives (e.g. a chat's reply).
 * @returns The response, with its body still to be read.
 */
export async function lambStream(url: string, options: LambRequestOptions): Promise<Response> {
  const response = await request(url, options);
  if (!response.ok) throw httpError(response, await readJson(response), options);
  return response;
}

/** The error for an answer with an HTTP error status. */
function httpError(
  response: Response,
  payload: { detail?: unknown },
  { errorMessage }: LambRequestOptions,
): LambHttpError {
  const detail = typeof payload.detail === 'string' ? payload.detail : undefined;
  if (response.status === 429) return new RateLimitError(secondsToWait(response, detail));
  return new LambHttpError(detail || errorMessage, response.status);
}

/**
 * How long LAMB asks to wait after a 429. The browser hides `Retry-After` from other
 * origins unless the server exposes it, and LAMB does not: its message says it too
 * ("… Retry in 42 seconds.").
 */
function secondsToWait(response: Response, detail: string | undefined): number | null {
  const seconds = response.headers.get('Retry-After') ?? /(\d+) seconds?\b/.exec(detail ?? '')?.[1];
  return seconds && /^\d+$/.test(seconds) ? Number(seconds) : null;
}

/** Sends the request and parses its body. */
async function send<T extends object>(
  url: string,
  options: LambRequestOptions,
): Promise<{ response: Response; payload: Partial<T> }> {
  const response = await request(url, options);
  return { response, payload: await readJson<T>(response) };
}

/** Sends the request, mapping transport failures and expired tokens. */
async function request(
  url: string,
  { method = 'GET', body, json, token, signal }: LambRequestOptions,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      body,
      headers: Object.keys(headers).length > 0 ? headers : undefined,
      signal,
    });
  } catch {
    throw new NetworkError();
  }

  if (token && response.status === 401) throw new SessionExpiredError();
  return response;
}

/** Parses a JSON body, tolerating empty or non-JSON responses. */
async function readJson<T extends object>(response: Response): Promise<Partial<T>> {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}
