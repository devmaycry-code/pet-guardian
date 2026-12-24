import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useAuthStore } from '../context/auth-store';
import { http, publicHttp } from './http';

const answer = (
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown = {},
) => {
  const response = { config, status, data, headers: {}, statusText: '' };
  return status < 400
    ? Promise.resolve(response)
    : Promise.reject(
        new AxiosError('refused', undefined, config, undefined, response),
      );
};

const token = () => useAuthStore.getState().accessToken;

describe('session renewal', () => {
  const original = {
    http: http.defaults.adapter,
    publicHttp: publicHttp.defaults.adapter,
  };
  let valid: string;
  let refreshes: number;
  let refreshStatus: number;

  beforeEach(() => {
    valid = 'fresh';
    refreshes = 0;
    refreshStatus = 200;
    useAuthStore.getState().setTokens({ accessToken: 'expired' });

    http.defaults.adapter = async (config) => {
      await Promise.resolve();
      return answer(
        config,
        config.headers.get('Authorization') === `Bearer ${valid}` ? 200 : 401,
      );
    };
    // Like the API, a token can be renewed only once.
    publicHttp.defaults.adapter = async (config) => {
      await Promise.resolve();
      refreshes += 1;
      const accepted = refreshStatus === 200 && refreshes === 1;
      return answer(
        config,
        accepted ? 200 : refreshStatus === 200 ? 401 : refreshStatus,
        {
          result: { access_token: 'fresh' },
        },
      );
    };
  });

  afterEach(() => {
    http.defaults.adapter = original.http;
    publicHttp.defaults.adapter = original.publicHttp;
    useAuthStore.getState().clearSession();
  });

  it('renews once for requests that expire together', async () => {
    await Promise.all([
      http.get('/feed'),
      http.get('/pets'),
      http.get('/auth/me'),
    ]);

    expect(refreshes).toBe(1);
    expect(token()).toBe('fresh');
  });

  it('uses the token another tab already renewed', async () => {
    const saved = JSON.parse(
      localStorage.getItem('petguardian-auth') ?? '{}',
    ) as { state: object };
    localStorage.setItem(
      'petguardian-auth',
      JSON.stringify({
        ...saved,
        state: { ...saved.state, accessToken: 'fresh' },
      }),
    );

    await http.get('/feed');

    expect(refreshes).toBe(0);
    expect(token()).toBe('fresh');
  });

  it('ends the session only when the API refuses to renew it', async () => {
    refreshStatus = 503;
    await expect(http.get('/feed')).rejects.toThrow();
    expect(token()).toBe('expired');

    refreshStatus = 401;
    await expect(http.get('/feed')).rejects.toThrow();
    expect(token()).toBeNull();
  });
});
