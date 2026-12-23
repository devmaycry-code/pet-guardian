import type { User } from '../types/domain';
import { useAuthStore } from '../context/auth-store';
import { http, publicHttp } from '../api/http';
import { mapApiUserToLocalUser } from '../api/mappers';

type ApiEnvelope<T> = {
  result?: T;
};

type ApiAuthPayload = {
  access_token?: string;
  refresh_token?: string | null;
  user?: ApiUser;
};

type ApiUser = Parameters<typeof mapApiUserToLocalUser>[0];

export type RegistrationRole = 'USER' | 'ONG' | 'TEMPORARY_HOME';

export const authService = {
  async login(credentials: { email: string; password: string }) {
    const response = await publicHttp.post<ApiEnvelope<ApiAuthPayload>>('/auth/login', credentials);
    return this.startSession(response.data?.result);
  },

  async register(account: { name: string; email: string; password: string; role: RegistrationRole }) {
    const response = await publicHttp.post<ApiEnvelope<ApiAuthPayload>>('/auth/register', account);
    return this.startSession(response.data?.result);
  },

  async startSession(payload: ApiAuthPayload | undefined): Promise<User | null> {
    const accessToken = payload?.access_token;
    const refreshToken = payload?.refresh_token ?? payload?.access_token ?? null;

    useAuthStore.getState().setTokens({
      accessToken: typeof accessToken === 'string' ? accessToken : null,
      refreshToken: typeof refreshToken === 'string' ? refreshToken : null,
    });

    if (payload?.user) {
      const hydratedUser = mapApiUserToLocalUser(payload.user, null);
      useAuthStore.getState().setCurrentUser(hydratedUser);
      return hydratedUser;
    }

    return this.restoreSession();
  },

  async restoreSession(): Promise<User | null> {
    const { currentUser, accessToken } = useAuthStore.getState();

    if (!accessToken) {
      return currentUser ?? null;
    }

    try {
      const response = await http.get<ApiEnvelope<ApiUser>>('/auth/me');
      const apiUser = response.data?.result;

      if (apiUser) {
        const hydratedUser = mapApiUserToLocalUser(apiUser, currentUser);
        useAuthStore.getState().setCurrentUser(hydratedUser);
        return hydratedUser;
      }
    } catch (error) {
      const status = (error as { response?: { status?: number } } | null)?.response?.status;

      if (status === 401 || status === 403) {
        useAuthStore.getState().clearSession();
      }

      return null;
    }

    return currentUser;
  },

  async resendConfirmation() {
    await http.post('/auth/email/resend');
  },

  /** Uses the values of the e-mail link; needs no login. */
  async confirmEmail(link: URLSearchParams): Promise<'confirmed' | 'invalid'> {
    const value = (name: string) => link.get(name) ?? '';
    const target = ['id', 'hash'].map((name) => encodeURIComponent(value(name)) || '-').join('/');

    try {
      await publicHttp.post(`/auth/email/verify/${target}`, undefined, {
        params: { expires: value('expires'), signature: value('signature') },
      });
    } catch (error) {
      if ((error as { response?: { status?: number } }).response?.status === 403) {
        return 'invalid';
      }
      throw error;
    }

    await this.restoreSession();
    return 'confirmed';
  },

  async logout() {
    const { accessToken } = useAuthStore.getState();

    try {
      if (accessToken) {
        await publicHttp.post(
          '/auth/logout',
          undefined,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        );
      }
    } finally {
      useAuthStore.getState().clearSession();
    }
  },
};
