import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../context/auth-store';
import { usePetStore } from '../context/pet-store';
import { petsService } from '../services/pets-service';
import { runtimeService } from '../services/runtime-service';
import { sponsorshipService } from '../services/sponsorship-service';
import { initialAppData } from '../test/app-data';
import { SupportsPage } from './supports-page';

const [first, second] = initialAppData.pets;

let root: Root;
let container: HTMLElement;

const open = (url: string) =>
  act(async () => {
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <SupportsPage />
      </MemoryRouter>,
    );
    await Promise.resolve();
  });
const submit = () =>
  container.querySelector<HTMLButtonElement>('button[type=submit]')!;

describe('SupportsPage', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.spyOn(runtimeService, 'load').mockResolvedValue();
    vi.spyOn(sponsorshipService, 'mySupports').mockResolvedValue([]);
    vi.spyOn(sponsorshipService, 'myTransactions').mockResolvedValue([]);
    vi.spyOn(petsService, 'list').mockResolvedValue({
      data: [first, second],
      meta: { current_page: 1, last_page: 1, total: 2 },
    });
    useAuthStore.getState().setCurrentUser(initialAppData.users[0]);
    usePetStore.getState().clearCatalog();
    usePetStore.getState().mergeRemotePets([first]);
    usePetStore
      .getState()
      .mergeRemoteOrganizations(initialAppData.organizations);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('starts with the pet of the link', async () => {
    vi.spyOn(petsService, 'show').mockResolvedValue(second);
    await open(`/supports?pet=${second.slug}`);

    expect(container.textContent).toContain(second.name);
    expect(submit().disabled).toBe(false);
  });

  it.each(['/supports?pet=sumiu', '/supports?organization=sumiu', '/supports'])(
    'never picks another target by itself: %s',
    async (url) => {
      vi.spyOn(petsService, 'show').mockResolvedValue(null);
      await open(url);

      expect(submit().disabled).toBe(true);
    },
  );

  it('does not take money for a personal pet', async () => {
    vi.spyOn(petsService, 'show').mockResolvedValue({
      ...second,
      tutor: { id: '7', name: 'Marina' },
    });
    await open(`/supports?pet=${second.slug}`);

    expect(container.textContent).toContain('não recebe dinheiro');
    expect(submit().disabled).toBe(true);
  });

  it('chooses a pet with the keyboard', async () => {
    await open('/supports');
    const input = container.querySelector<HTMLInputElement>('[role=combobox]')!;
    const press = (key: string) =>
      act(async () => {
        input.dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true }),
        );
        await Promise.resolve();
      });

    await press('ArrowDown');
    await press('ArrowDown');
    expect(input.getAttribute('aria-activedescendant')).toBeTruthy();
    await press('Enter');

    expect(container.querySelector('[role=combobox]')).toBeNull();
    expect(container.textContent).toContain(second.name);
    expect(submit().disabled).toBe(false);
  });
});
