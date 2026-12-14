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

export const appInfo = {
  name: 'Cab Booking Driver',
  slug: 'cab-booking-driver',
  androidPackage: 'com.cabbooking.driver',
} as const;
