import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../context/auth-store';
import { usePetStore } from '../context/pet-store';
import { petsService } from '../services/pets-service';
import { initialAppData } from '../test/app-data';
import type { User } from '../types/domain';
import { DashboardPage } from './dashboard-page';

let root: Root;
let container: HTMLElement;

const renderFor = async (user: Partial<User>) => {
  useAuthStore.getState().setCurrentUser({
    ...initialAppData.users[0],
    organizationId: undefined,
    temporaryHomeId: undefined,
    ...user,
  });

  await act(async () => {
    root.render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    );
    await Promise.resolve();
  });

  return container.innerHTML;
};

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.spyOn(petsService, 'managed').mockResolvedValue([]);
    container = document.createElement('div');
    root = createRoot(container);

    const [pet] = initialAppData.pets;
    usePetStore.getState().clearCatalog();
    usePetStore
      .getState()
      .mergeRemoteOrganizations([
        { ...initialAppData.organizations[0], id: '1', name: 'ONG Um' },
      ]);
    usePetStore.getState().mergeRemotePets([
      {
        ...pet,
        id: '10',
        remoteId: '10',
        slug: 'da-ong',
        name: 'PetDaOng',
        organizationId: '1',
      },
      {
        ...pet,
        id: '20',
        remoteId: '20',
        slug: 'do-lar',
        name: 'PetDoLar',
        organizationId: '',
        temporaryHomeId: '1',
      },
    ]);
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('does not open the organization that shares the temporary home id', async () => {
    const html = await renderFor({
      role: 'temporary_home_manager',
      temporaryHomeId: '1',
    });

    expect(html).toContain('Seu lar temporário');
    expect(html).toContain('PetDoLar');
    expect(html).not.toContain('ONG Um');
    expect(html).not.toContain('PetDaOng');
  });

  it('shows only the pets of the managed organization', async () => {
    const html = await renderFor({ role: 'ngo_manager', organizationId: '1' });

    expect(html).toContain('ONG Um');
    expect(html).toContain('PetDaOng');
    expect(html).not.toContain('PetDoLar');
  });

  it('lets a tutor edit and ask for help, but never raise money', async () => {
    const user = { id: '7', role: 'pawdrinho' as const };
    usePetStore.getState().mergeRemotePets([
      {
        ...initialAppData.pets[0],
        id: '30',
        remoteId: '30',
        slug: 'do-tutor',
        name: 'PetDoTutor',
        organizationId: '',
        tutor: { id: '7', name: 'Marina' },
      },
    ]);
    const html = await renderFor(user);

    expect(html).toContain('Meus pets');
    expect(html).not.toContain('PetDaOng');
    const button = (name: string) =>
      [...container.querySelectorAll('button')].find(
        (entry) =>
          entry.textContent === name ||
          entry.getAttribute('aria-label') === name,
      );
    expect(button('Arrecadar')).toBeUndefined();
    expect(button('Excluir PetDoTutor')).toBeDefined();

    act(() => button('Pedir ajuda')?.click());
    expect(container.querySelector('option[value=LOST]')).not.toBeNull();

    act(() => button('Editar PetDoTutor')?.click());
    expect(container.textContent).toContain('Editar PetDoTutor');
    expect(button('Salvar alterações')).toBeDefined();
    expect(container.querySelector<HTMLInputElement>('form input')?.value).toBe(
      'PetDoTutor',
    );
  });

  it.each([
    [true, false],
    [false, true],
  ])(
    'asks which animal it is and limits wild ones (verified: %s)',
    async (responsibleVerified, wildDisabled) => {
      await renderFor({
        role: 'ngo_manager',
        organizationId: '1',
        responsibleVerified,
      });
      const openForm = [...container.querySelectorAll('button')].find(
        (button) => button.textContent === 'Cadastrar pet',
      );
      act(() => openForm?.click());

      const species = [...container.querySelectorAll('select')].find((select) =>
        select.querySelector('option[value="other"]'),
      )!;
      expect(container.textContent).not.toContain('Qual animal?');

      act(() => {
        species.value = 'other';
        species.dispatchEvent(new Event('change', { bubbles: true }));
      });

      expect(container.textContent).toContain('Qual animal?');
      expect(
        container.querySelector<HTMLInputElement>(
          'input[maxlength="60"][required]',
        ),
      ).not.toBeNull();
      expect(
        container.querySelector<HTMLInputElement>('input[type=checkbox]')
          ?.disabled,
      ).toBe(wildDisabled);
    },
  );
});
