import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Page } from '../api/collection';
import { LoadMore } from '../components/ui/load-more';
import { usePagedList } from './use-paged-list';

type Item = { id: string };
type Load = (page: number) => Promise<Page<Item>>;

const page = (ids: string[], current: number, last: number): Page<Item> => ({
  data: ids.map((id) => ({ id })),
  meta: { current_page: current, last_page: last, total: 3 },
});

function List({ load }: { load: Load }) {
  const list = usePagedList(load);
  return (
    <>
      <output>{list.items.map(({ id }) => id).join(',')}</output>
      <LoadMore label="Ver mais" list={list} />
    </>
  );
}

let root: Root;
let container: HTMLElement;

const render = (load: Load) =>
  act(async () => {
    root.render(<List load={load} />);
    await Promise.resolve();
  });
const items = () => container.querySelector('output')?.textContent;
const button = () => container.querySelector('button');
const clickMore = () =>
  act(async () => {
    button()?.click();
    await Promise.resolve();
  });

describe('usePagedList', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });

  it('accumulates pages without repeating items and stops at the last one', async () => {
    await render((number) =>
      Promise.resolve(
        number === 1 ? page(['a', 'b'], 1, 2) : page(['b', 'c'], 2, 2),
      ),
    );
    expect(items()).toBe('a,b');

    await clickMore();
    expect(items()).toBe('a,b,c');
    expect(button()).toBeNull();
  });

  it('keeps the loaded items when the next page fails and allows a retry', async () => {
    const load = vi
      .fn<Load>()
      .mockResolvedValueOnce(page(['a'], 1, 2))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(page(['b'], 2, 2));
    await render(load);

    await clickMore();
    expect(items()).toBe('a');
    expect(container.querySelector('[role=alert]')).not.toBeNull();

    await clickMore();
    expect(items()).toBe('a,b');
  });

  it('ignores answers of a previous filter', async () => {
    let answerOld: (value: Page<Item>) => void = () => undefined;
    const old: Load = (number) =>
      number === 1
        ? Promise.resolve(page(['old'], 1, 2))
        : new Promise((resolve) => {
            answerOld = resolve;
          });
    await render(old);
    await clickMore();

    await render(() => Promise.resolve(page(['new'], 1, 1)));
    await act(async () => {
      answerOld(page(['late'], 2, 2));
      await Promise.resolve();
    });
    expect(items()).toBe('new');
  });
});
