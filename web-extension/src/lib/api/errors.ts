import { t } from '../i18n/index.svelte';

/** Raised when the LAMB server cannot be reached at all (DNS, CORS, server down…). */
export class NetworkError extends Error {
  constructor() {
    super(t('errors.network'));
    this.name = 'NetworkError';
  }
}

/** Raised when the stored token is no longer accepted by the server. */
export class SessionExpiredError extends Error {
  constructor() {
    super(t('errors.sessionExpired'));
    this.name = 'SessionExpiredError';
  }
}
