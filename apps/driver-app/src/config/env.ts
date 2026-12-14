export interface ApiUrlConfigStatus {
  apiUrl: string | null;
  isConfigured: boolean;
  isLoopbackHost: boolean;
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function normalizeUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.replace(/\/+$/, '');
}

function detectLoopbackHost(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    return LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Inspects EXPO_PUBLIC_API_URL without making network calls or hardcoding
 * a localhost production fallback.
 */
export function getApiUrlConfigStatus(
  rawUrl: string | undefined = process.env.EXPO_PUBLIC_API_URL,
): ApiUrlConfigStatus {
  const apiUrl = normalizeUrl(rawUrl);

  if (!apiUrl) {
    return {
      apiUrl: null,
      isConfigured: false,
      isLoopbackHost: false,
    };
  }

  return {
    apiUrl,
    isConfigured: true,
    isLoopbackHost: detectLoopbackHost(apiUrl),
  };
}

/**
 * Returns the validated API base URL for network requests.
 * Throws if EXPO_PUBLIC_API_URL is unset or not an HTTP(S) URL.
 */
export function getApiBaseUrl(
  rawUrl: string | undefined = process.env.EXPO_PUBLIC_API_URL,
): string {
  const status = getApiUrlConfigStatus(rawUrl);
  if (!status.isConfigured || !status.apiUrl) {
    throw new Error(
      'API base URL is not configured. Set EXPO_PUBLIC_API_URL in your environment.',
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(status.apiUrl);
  } catch {
    throw new Error('EXPO_PUBLIC_API_URL must be a valid URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('EXPO_PUBLIC_API_URL must use http:// or https://.');
  }

  return status.apiUrl;
}

export const appInfo = {
  name: 'Cab Booking Driver',
  slug: 'cab-booking-driver',
  androidPackage: 'com.cabbooking.driver',
} as const;
