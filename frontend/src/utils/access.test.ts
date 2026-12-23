import { describe, expect, it } from 'vitest';
import { initialAppData } from '../test/app-data';
import type { User } from '../types/domain';
import { homePathFor } from './access';

const user = (overrides: Partial<User>): User => ({
  ...initialAppData.users[0],
  organizationId: undefined,
  temporaryHomeId: undefined,
  ...overrides,
});

describe('homePathFor', () => {
  it.each([
    [{ role: 'admin' }, '/admin'],
    [{ role: 'pawdrinho' }, '/pets'],
    [{ role: 'ngo_manager' }, '/responsible-profile'],
    [{ role: 'temporary_home_manager' }, '/responsible-profile'],
    [{ role: 'ngo_manager', organizationId: '1' }, '/ngo/dashboard'],
    [{ role: 'temporary_home_manager', temporaryHomeId: '1' }, '/ngo/dashboard'],
  ] satisfies [Partial<User>, string][])('sends %o to %s', (overrides, path) => {
    expect(homePathFor(user(overrides))).toBe(path);
  });
});
