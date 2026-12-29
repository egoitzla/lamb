import { t } from '../i18n/index.svelte';

/** Raised when the LAMB server cannot be reached at all (DNS, CORS, server down…). */
export class NetworkError extends Error {
  constructor() {
    super(t('errors.network'));
    this.name = 'NetworkError';
  }
}

/** Raised when the server answers with an HTTP error; `status` tells which. */
export class LambHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'LambHttpError';
  }
}

/** Raised when LAMB asks to slow down (HTTP 429), e.g. after too many imports in a minute. */
export class RateLimitError extends LambHttpError {
  constructor(
    /** Seconds until LAMB takes another request; null if it did not say. */
    readonly retryAfter: number | null,
  ) {
    super(t('errors.rateLimited'), 429);
    this.name = 'RateLimitError';
  }
}

/** Raised when LAMB answers but its knowledge base server is offline or not configured. */
export class KbServerOfflineError extends Error {
  constructor() {
    super(t('errors.kbServerOffline'));
    this.name = 'KbServerOfflineError';
  }
}

/** Raised when the stored token is no longer accepted by the server. */
export class SessionExpiredError extends Error {
  constructor() {
    super(t('errors.sessionExpired'));
    this.name = 'SessionExpiredError';
  }
}
