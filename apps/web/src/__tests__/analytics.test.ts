/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';

const UMAMI_WEBSITE_ID = '5639b171-5d0a-49d8-8259-dcf4c01b1252';

describe('Umami analytics scripts in index.html', () => {
  it('includes both deferred hello.js and recorder.js scripts in <head> with the expected website id', () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(indexHtml, 'text/html');
    const headScripts = Array.from(doc.head.querySelectorAll('script[src]'));

    const expectedSrcs = [
      'https://hey.synapsr.io/hello.js',
      'https://hey.synapsr.io/recorder.js',
    ];

    for (const expectedSrc of expectedSrcs) {
      const script = headScripts.find((el) => el.getAttribute('src') === expectedSrc);
      expect(script, `missing script ${expectedSrc} in <head>`).toBeDefined();
      expect(script?.hasAttribute('defer'), `expected defer on ${expectedSrc}`).toBe(true);
      expect(script?.getAttribute('data-website-id')).toBe(UMAMI_WEBSITE_ID);
    }
  });
});
