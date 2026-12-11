import { afterEach, describe, expect, it, vi } from 'vitest';
import { Widget } from '../../src/content/widget';

afterEach(() => vi.unstubAllGlobals());

describe('the floating panel', () => {
  it('closes cleanly in a copy of the page agent cut off by an extension reload', () => {
    // Once Alter reloads, an old copy's extension APIs are gone: chrome is there, chrome.storage isn't.
    vi.stubGlobal('chrome', {});
    const widget = new Widget(document);
    expect(() => widget.close()).not.toThrow();
    expect(widget.state).toBe('closed');
  });
});
