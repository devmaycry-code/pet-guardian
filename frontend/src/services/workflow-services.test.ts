import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../context/auth-store';
import { usePetStore } from '../context/pet-store';
import { useRuntimeStore } from '../context/runtime-store';
import { initialAppData } from '../test/app-data';
import { authService } from './auth-service';
import { followService } from './follow-service';
import { petsService } from './pets-service';
import { publicCatalogService } from './public-catalog-service';
import { reportsService } from './reports-service';
import { sponsorshipService } from './sponsorship-service';

const httpMock = vi.hoisted(() => ({
  http: { get: vi.fn(), post: vi.fn(), delete: vi.fn(), patch: vi.fn() },
  publicHttp: { get: vi.fn(), post: vi.fn() },
}));

vi.mock('../api/http', () => httpMock);

const response = (result: unknown) => Promise.resolve({ data: { result } });

const apiUser = { id: 7, name: 'Marina Rocha', email: 'marina@petguardian.dev', role: 'USER' };

const followerCount = (petId: string) =>
  usePetStore.getState().pets.find((pet) => pet.id === petId)?.followerCount ?? 0;

describe('workflow services', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();
    useAuthStore.getState().clearSession();
    usePetStore.getState().clearCatalog();
    usePetStore.getState().mergeRemotePets(structuredClone(initialAppData.pets));
  });

  it('authenticates with email and password and clears the session on logout', async () => {
    const credentials = { email: 'marina@petguardian.dev', password: 'password' };
    httpMock.publicHttp.post.mockReturnValue(response({ access_token: 'token', user: apiUser }));

    const user = await authService.login(credentials);

    expect(httpMock.publicHttp.post).toHaveBeenCalledWith('/auth/login', credentials);
    expect(user?.email).toBe('marina@petguardian.dev');
    expect(user?.role).toBe('pawdrinho');
    expect(useAuthStore.getState().accessToken).toBe('token');

    await authService.logout();
    expect(useAuthStore.getState().currentUser).toBeNull();
    expect(useAuthStore.getState().accessToken).toBeNull();
  });

  it('keeps the auth and pet stores aligned when following pets', async () => {
    useAuthStore
      .getState()
      .setCurrentUser(initialAppData.users.find((user) => user.id === 'user-marina') ?? null);
    const initialCount = followerCount('pet-mel');
    httpMock.http.post.mockReturnValue(response({ ...apiUser, followed_pet_ids: ['pet-mel'] }));
    httpMock.http.delete.mockReturnValue(response({ ...apiUser, followed_pet_ids: [] }));

    await expect(followService.followPet('pet-mel')).resolves.toBe(true);
    expect(useAuthStore.getState().currentUser?.followedPetIds).toEqual(['pet-mel']);
    expect(followerCount('pet-mel')).toBe(initialCount + 1);

    await expect(followService.followPet('pet-mel')).resolves.toBe(false);
    expect(httpMock.http.post).toHaveBeenCalledTimes(1);

    await expect(followService.unfollowPet('pet-mel')).resolves.toBe(true);
    expect(useAuthStore.getState().currentUser?.followedPetIds).not.toContain('pet-mel');
    expect(followerCount('pet-mel')).toBe(initialCount);
  });

  it('stores the support returned by the API', async () => {
    httpMock.http.post.mockReturnValue(
      response({
        sponsorship: {
          id: 11,
          user_id: 7,
          pet_id: 901,
          target_type: 'pet',
          target_identifier: '901',
          monthly_amount: '50.00',
          status: 'PENDING_CHECKOUT',
          gateway: 'stripe',
        },
        checkout_url: 'https://checkout.test/session',
      }),
    );

    const { support, checkoutUrl } = await sponsorshipService.createSupport({
      targetType: 'pet',
      targetId: '901',
      monthlyAmount: 50,
    });

    expect(httpMock.http.post).toHaveBeenCalledWith('/sponsorships/checkout', {
      pet_id: 901,
      monthly_amount: 50,
    });
    expect(support.status).toBe('pending_checkout');
    expect(checkoutUrl).toBe('https://checkout.test/session');
    expect(usePetStore.getState().sponsorships[0]?.id).toBe('11');
  });

  it('reads the plain lists returned by the API for supports and transactions', async () => {
    httpMock.http.get.mockReturnValueOnce(
      response([
        {
          id: 11,
          user_id: 7,
          target_type: 'organization',
          target_identifier: '1',
          monthly_amount: '35.00',
          status: 'ACTIVE',
        },
      ]),
    );
    await expect(sponsorshipService.mySupports()).resolves.toHaveLength(1);

    httpMock.http.get.mockReturnValueOnce(
      response([
        {
          id: 1,
          target_type: 'organization',
          target_identifier: '1',
          amount: '35.00',
          payment_method: 'card',
          status: 'PAID',
        },
      ]),
    );
    await expect(sponsorshipService.myTransactions()).resolves.toHaveLength(1);
  });

  it('loads organizations and paginated pets into the catalog', async () => {
    const organization = { id: 1, name: 'ONG', slug: 'ong', city: 'Curitiba', state: 'PR' };
    httpMock.publicHttp.get.mockImplementation((url: string) =>
      response(url === '/organizations' ? [organization] : url === '/pets' ? { data: [] } : []),
    );

    await publicCatalogService.sync();
    expect(usePetStore.getState().organizations[0]?.name).toBe('ONG');
  });

  it('reports only pets already synchronized with the API', async () => {
    const payload = { reason: 'missing_accountability' as const, description: 'Teste' };
    const pet = { ...initialAppData.pets[0], id: '901', remoteId: '901', slug: 'pingo' };
    usePetStore.getState().mergeRemotePets([pet]);
    httpMock.http.post.mockReturnValue(
      response({ id: 21, target_id: 901, status: 'OPEN', ...payload }),
    );

    const report = await reportsService.create({ petId: '901', ...payload });

    expect(report.petId).toBe('901');
    expect(usePetStore.getState().reports[0]?.id).toBe('21');
    await expect(reportsService.create({ petId: 'inexistente', ...payload })).rejects.toThrow();
  });

  it('asks the API to filter and never answers with local pets', async () => {
    const meta = { current_page: 2, last_page: 2, total: 13 };
    httpMock.publicHttp.get.mockReturnValueOnce(response({ data: [], meta }));

    await expect(
      petsService.list({ query: 'thor', species: 'all', status: 'temporary_home', urgency: 'high' }, 2),
    ).resolves.toEqual({ data: [], meta });
    expect(httpMock.publicHttp.get).toHaveBeenCalledWith('/pets', {
      params: { search: 'thor', status: 'SPONSORED', urgency_level: 'HIGH', page: 2 },
    });

    httpMock.publicHttp.get.mockRejectedValueOnce(new Error('offline'));
    await expect(petsService.list()).rejects.toThrow('offline');
  });

  it('forgets a pet that was removed or taken down', async () => {
    httpMock.http.get.mockRejectedValue({ response: { status: 404 } });
    await expect(petsService.profile('thor')).resolves.toBeNull();
    expect(usePetStore.getState().pets.some((pet) => pet.slug === 'thor')).toBe(false);

    httpMock.http.get.mockRejectedValue(new Error('offline'));
    await expect(petsService.profile('nina')).rejects.toThrow('offline');
  });

  it('loads every page of the managed pets', async () => {
    const page = (current: number, id: number) =>
      response({
        data: [{ id, name: `Pet ${id}`, slug: `pet-${id}`, species: 'dog', gender: 'male', size: 'small', story: 'x' }],
        meta: { current_page: current, last_page: 2, total: 2 },
      });
    httpMock.http.get.mockReturnValueOnce(page(1, 901)).mockReturnValueOnce(page(2, 902));

    const pets = await petsService.managed();
    expect(pets.map((pet) => pet.id)).toEqual(['901', '902']);
  });

  it('answers null for an unknown address and fails on other errors', async () => {
    httpMock.publicHttp.get.mockRejectedValueOnce({ response: { status: 404 } });
    await expect(petsService.show('sumiu')).resolves.toBeNull();

    httpMock.publicHttp.get.mockRejectedValueOnce(new Error('offline'));
    await expect(petsService.show('thor')).rejects.toThrow('offline');
  });
});

describe('payments switch in the services', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    usePetStore.getState().clearCatalog();
    httpMock.publicHttp.get.mockReturnValue(response([]));
  });

  it.each([true, false])('asks for money data only when payments are on: %s', async (paymentsEnabled) => {
    useRuntimeStore.setState({ paymentsEnabled });
    httpMock.http.get.mockReturnValue(Promise.reject(Object.assign(new Error(), { response: { status: 404 } })));

    await publicCatalogService.sync();
    await petsService.profile('luna');

    const urls = [...httpMock.publicHttp.get.mock.calls, ...httpMock.http.get.mock.calls].map(([url]) => url as string);
    expect(urls.includes('/transparency')).toBe(paymentsEnabled);
    expect(urls.includes('/pets/luna/needs')).toBe(paymentsEnabled);
    expect(urls.includes('/pets/luna/transparency')).toBe(paymentsEnabled);
    useRuntimeStore.setState({ paymentsEnabled: false });
  });

  it('forwards the values of the e-mail link and separates invalid links from failures', async () => {
    const link = new URLSearchParams({ id: '7', hash: 'abc', expires: '99', signature: 'xyz' });
    httpMock.publicHttp.post.mockReturnValueOnce(response(null));
    await expect(authService.confirmEmail(link)).resolves.toBe('confirmed');
    expect(httpMock.publicHttp.post).toHaveBeenCalledWith('/auth/email/verify/7/abc', undefined, {
      params: { expires: '99', signature: 'xyz' },
    });

    const refused = Object.assign(new Error('refused'), { response: { status: 403 } });
    httpMock.publicHttp.post.mockReturnValueOnce(Promise.reject(refused));
    await expect(authService.confirmEmail(link)).resolves.toBe('invalid');

    httpMock.publicHttp.post.mockReturnValueOnce(Promise.reject(new Error('offline')));
    await expect(authService.confirmEmail(link)).rejects.toThrow('offline');
  });

  it('sends the signed values of an e-mail change in the order the API checks', async () => {
    httpMock.publicHttp.post.mockReturnValueOnce(response(null));

    await expect(
      authService.confirmEmail(new URLSearchParams('id=7&hash=abc&address=6162&expires=99&signature=xyz')),
    ).resolves.toBe('changed');

    const [url, , options] = httpMock.publicHttp.post.mock.calls[0] as [string, unknown, { params: object }];
    expect(url).toBe('/auth/email/change/7/abc');
    expect(Object.entries(options.params)).toEqual([
      ['address', '6162'],
      ['expires', '99'],
      ['signature', 'xyz'],
    ]);
  });

  it('ends the local session after a password reset and swaps the token after a change', async () => {
    useAuthStore.getState().setTokens({ accessToken: 'old' });
    const refused = Object.assign(new Error('refused'), { response: { status: 403 } });
    const data = { email: 'a@b.co', token: 'x', password: 'nova-senha' };

    httpMock.publicHttp.post.mockReturnValueOnce(Promise.reject(refused));
    await expect(authService.resetPassword(data)).resolves.toBe('invalid');
    expect(useAuthStore.getState().accessToken).toBe('old');

    httpMock.publicHttp.post.mockReturnValueOnce(response(null));
    await expect(authService.resetPassword(data)).resolves.toBe('done');
    expect(useAuthStore.getState().accessToken).toBeNull();

    httpMock.http.patch.mockReturnValueOnce(response({ access_token: 'new', user: apiUser }));
    await authService.changePassword({ password: 'nova-senha', currentPassword: 'password' });
    expect(httpMock.http.patch).toHaveBeenCalledWith('/auth/password', {
      password: 'nova-senha',
      current_password: 'password',
    });
    expect(useAuthStore.getState().accessToken).toBe('new');
  });
});
