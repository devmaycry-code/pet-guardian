import type { User } from '../types/domain';
import { useAuthStore } from '../context/auth-store';
import { http, publicHttp } from '../api/http';
import { mapApiUserToLocalUser } from '../api/mappers';
import { pushService } from './push-service';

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

/** A link that expired, was used or was altered answers 403. */
const acceptsLink = async (request: Promise<unknown>): Promise<boolean> => {
  try {
    await request;
    return true;
  } catch (error) {
    if ((error as { response?: { status?: number } }).response?.status === 403) {
      return false;
    }
    throw error;
  }
};

export const authService = {
  async googleOptions() {
    const response = await publicHttp.get<ApiEnvelope<{ client_id: string; nonce: string } | null>>('/auth/google');
    return response.data.result;
  },

  async loginWithGoogle(credential: string, role: RegistrationRole, password?: string) {
    const response = await publicHttp.post<ApiEnvelope<ApiAuthPayload>>('/auth/google', {
      credential, role, password,
    });
    return this.startSession(response.data.result);
  },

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
      // The device follows the new session, e.g. after changing the password.
      void pushService.sync();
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

  async requestPasswordReset(email: string) {
    await publicHttp.post('/auth/password/forgot', { email });
  },

  /** Every session of the account ends, including one open in this browser. */
  async resetPassword(data: {
    email: string;
    token: string;
    password: string;
  }): Promise<'done' | 'invalid'> {
    const done = await acceptsLink(publicHttp.post('/auth/password/reset', data));

    if (!done) {
      return 'invalid';
    }

    useAuthStore.getState().clearSession();
    return 'done';
  },

  /** The API ends the other sessions and returns a new one for this browser. */
  async changePassword(data: { password: string; currentPassword: string }) {
    const response = await http.patch<ApiEnvelope<ApiAuthPayload>>('/auth/password', {
      password: data.password,
      current_password: data.currentPassword,
    });
    await this.startSession(response.data?.result);
  },

  /** Removes the account for good; the browser forgets the session with it. */
  async deleteAccount(currentPassword: string) {
    await http.delete('/auth/account', {
      data: { current_password: currentPassword },
    });
    useAuthStore.getState().clearSession();
  },

  async requestEmailChange(data: { email: string; currentPassword: string }) {
    await http.post('/auth/email/change', {
      email: data.email,
      current_password: data.currentPassword,
    });
  },

  /** Uses the values of the e-mail link, which confirm the account or change its address; needs no login. */
  async confirmEmail(link: URLSearchParams): Promise<'confirmed' | 'changed' | 'invalid'> {
    const value = (name: string) => link.get(name) ?? '';
    const target = ['id', 'hash'].map((name) => encodeURIComponent(value(name)) || '-').join('/');
    const signed = { expires: value('expires'), signature: value('signature') };
    const changes = link.has('address');

    // The API checks the signature over the values in this order.
    const accepted = await acceptsLink(
      changes
        ? publicHttp.post(`/auth/email/change/${target}`, undefined, {
            params: { address: value('address'), ...signed },
          })
        : publicHttp.post(`/auth/email/verify/${target}`, undefined, { params: signed }),
    );

    if (!accepted) {
      return 'invalid';
    }

    await this.restoreSession();
    return changes ? 'changed' : 'confirmed';
  },

  async logout() {
    await pushService.signOut();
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
