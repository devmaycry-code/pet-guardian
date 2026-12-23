import { beforeEach, describe, expect, it } from 'vitest';
import { initialAppData } from '../test/app-data';
import { useAuthStore } from './auth-store';

const marina = initialAppData.users.find((user) => user.id === 'user-marina') ?? null;

describe('useAuthStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearSession();
  });

  it('keeps the follow list consistent for the current user', () => {
    useAuthStore.getState().setCurrentUser(marina);
    expect(useAuthStore.getState().currentUser?.name).toBe('Marina Rocha');

    useAuthStore.getState().followPet('pet-mel');
    useAuthStore.getState().followPet('pet-mel');
    expect(
      useAuthStore.getState().currentUser?.followedPetIds.filter((petId) => petId === 'pet-mel'),
    ).toHaveLength(1);

    useAuthStore.getState().unfollowPet('pet-luna');
    expect(useAuthStore.getState().currentUser?.followedPetIds).not.toContain('pet-luna');
  });

  it('clears user and tokens on logout and ignores follows without a session', () => {
    useAuthStore.getState().setCurrentUser(marina);
    useAuthStore.getState().setTokens({ accessToken: 'token', refreshToken: 'refresh' });
    useAuthStore.getState().logout();

    expect(useAuthStore.getState().currentUser).toBeNull();
    expect(useAuthStore.getState().accessToken).toBeNull();

    useAuthStore.getState().followPet('pet-mel');
    expect(useAuthStore.getState().currentUser).toBeNull();
  });
});
