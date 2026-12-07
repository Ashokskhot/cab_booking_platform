import axios from 'axios';

type ApiErrorPayload = {
  message?: unknown;
};

export function apiErrorMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError<ApiErrorPayload>(error)) return fallback;
  if (!error.response || error.response.status >= 500) return fallback;
  const message = error.response?.data?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (Array.isArray(message) && message.every((item) => typeof item === 'string')) {
    return message.join(' ');
  }
  return fallback;
}
