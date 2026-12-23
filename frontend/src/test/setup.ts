import { afterEach } from 'vitest';

// Node 25+ expoe um localStorage proprio (indefinido sem --localstorage-file),
// que impede o Vitest de publicar o do jsdom.
const { jsdom } = globalThis as unknown as { jsdom: { window: Window } };

for (const key of ['localStorage', 'sessionStorage'] as const) {
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value: jsdom.window[key],
  });
}

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
