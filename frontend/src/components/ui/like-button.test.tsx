import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../../context/auth-store';
import { likeService } from '../../services/like-service';
import { initialAppData } from '../../test/app-data';
import { LikeButton } from './like-button';

let root: Root;
let container: HTMLElement;

const post = {
  ...initialAppData.timelinePosts[0],
  likesCount: 2,
  liked: false,
};

function LoginProbe() {
  const { state } = useLocation() as { state: { from: string } };
  return <p>login from {state.from}</p>;
}

const render = () => {
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/pets/luna']}>
        <Routes>
          <Route element={<LikeButton post={post} />} path="/pets/luna" />
          <Route element={<LoginProbe />} path="/login" />
        </Routes>
      </MemoryRouter>,
    );
  });
};

const click = () =>
  act(async () => {
    container.querySelector('button')?.click();
    await Promise.resolve();
  });

describe('LikeButton', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    useAuthStore.getState().clearSession();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('sends visitors to login and keeps the page to return to', async () => {
    const setLiked = vi.spyOn(likeService, 'setLiked');
    render();
    await click();

    expect(container.textContent).toBe('login from /pets/luna');
    expect(setLiked).not.toHaveBeenCalled();
  });

  it('toggles with the count answered by the API and reports failures', async () => {
    useAuthStore.getState().setCurrentUser(initialAppData.users[0]);
    const setLiked = vi
      .spyOn(likeService, 'setLiked')
      .mockResolvedValueOnce({ liked: true, likesCount: 5 })
      .mockRejectedValueOnce(new Error('offline'));
    render();
    const button = container.querySelector('button');

    await click();
    expect(setLiked).toHaveBeenLastCalledWith(post, true);
    expect(button?.getAttribute('aria-pressed')).toBe('true');
    expect(button?.textContent).toBe('5');

    await click();
    expect(setLiked).toHaveBeenLastCalledWith(post, false);
    expect(button?.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('[role=alert]')).not.toBeNull();
  });
});
