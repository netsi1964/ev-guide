import { cleanup } from '@testing-library/svelte';
import { afterEach } from 'vitest';

declare global {
  var __UI_SDK_STRICT__: boolean | undefined;
}
globalThis.__UI_SDK_STRICT__ = true;

// jsdom mangler disse; UI SDK's popups, lister og dialoger bruger dem. Kun i jsdom-tests.
if (typeof document !== 'undefined') {
  HTMLElement.prototype.showPopover = function () {};
  HTMLElement.prototype.hidePopover = function () {};
  Element.prototype.getAnimations = () => [];
  Element.prototype.scrollIntoView = function () {};
  Element.prototype.checkVisibility = () => true;
  Element.prototype.getClientRects = () => [] as unknown as DOMRectList;
  document.elementFromPoint = () => null;
  document.elementsFromPoint = () => [];
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  document.head.append(Object.assign(document.createElement('style'), { textContent: '[popover] { display: block !important }' }));

  globalThis.CSS ??= { escape: (s: string) => s.replace(/[^\w-]/g, (c) => `\\${c}`) } as typeof CSS;
  // jsdom har ikke CSS.supports; UI SDK kalder den i en timer, når en modal låser siden.
  if (typeof CSS.supports !== 'function') CSS.supports = () => false;
}

afterEach(cleanup);
