import axios, {
  AxiosHeaders,
  type AxiosError,
  type AxiosInstance,
  type CreateAxiosDefaults,
  type InternalAxiosRequestConfig,
} from 'axios';
import { useAuthStore } from '../context/auth-store';

type ApiEnvelope<T> = {
  result?: T;
};

type ApiAuthPayload = {
  access_token?: string;
  refresh_token?: string | null;
};

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

const apiBaseUrl =
  typeof import.meta.env.VITE_API_BASE_URL === 'string'
    ? import.meta.env.VITE_API_BASE_URL
    : 'http://localhost:8080/api';

const httpConfig: CreateAxiosDefaults = {
  baseURL: apiBaseUrl,
  timeout: 8000,
};

export const publicHttp: AxiosInstance = axios.create(httpConfig);
export const http: AxiosInstance = axios.create(httpConfig);

http.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  const headers = AxiosHeaders.from(config.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  config.headers = headers;
  return config;
});

let renewal: Promise<void> | null = null;

/** A token can be renewed only once, so requests that expire together share the renewal. */
const renewSession = () =>
  (renewal ??= publicHttp
    .post<ApiEnvelope<ApiAuthPayload>>('/auth/refresh', undefined, {
      headers: { Authorization: `Bearer ${useAuthStore.getState().accessToken}` },
    })
    .then((response) => {
      const payload = response.data?.result;

      if (typeof payload?.access_token !== 'string') {
        throw new Error('The renewed session has no token.');
      }

      useAuthStore.getState().setTokens({
        accessToken: payload.access_token,
        refreshToken: payload.refresh_token ?? payload.access_token,
      });
    })
    .finally(() => {
      renewal = null;
    }));

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry
    ) {
      return Promise.reject(error);
    }

    // Another tab may have renewed the session or changed the password.
    await useAuthStore.persist.rehydrate();
    const currentToken = useAuthStore.getState().accessToken;

    if (!currentToken) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    if (originalRequest.headers.get('Authorization') === `Bearer ${currentToken}`) {
      try {
        await renewSession();
      } catch (renewalError) {
        // Being offline or a busy server is not a reason to sign the person out.
        if ((renewalError as AxiosError).response?.status === 401) {
          useAuthStore.getState().clearSession();
        }
        return Promise.reject(error);
      }
    }

    // The request interceptor adds the current token.
    return http.request(originalRequest);
  },
);

export const apiErrorMessage = (error: unknown, fallback: string): string => {
  if (!axios.isAxiosError<{ detail?: string; errors?: Record<string, string[]> }>(error)) {
    return fallback;
  }

  // These come with a sentence written for the person.
  if (error.response?.status === 403 || error.response?.status === 429) {
    return error.response.data?.detail ?? fallback;
  }

  return Object.values(error.response?.data?.errors ?? {})[0]?.[0] ?? fallback;
};
