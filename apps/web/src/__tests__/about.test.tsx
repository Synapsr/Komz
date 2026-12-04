import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AboutSection } from '../components/AboutSection';
import { LINKS } from '../i18n/translations';

afterEach(() => {
  cleanup();
});

describe('AboutSection', () => {
  it('renders FR copy and all verified partner and initiative links', () => {
    const { container } = render(<AboutSection locale="fr" />);
    const section = container.querySelector('section#about');
    expect(section).not.toBeNull();
    expect(section?.textContent).toContain('Porté par Synapsr et Lumy, à Brest.');
    expect(section?.textContent).toContain('27 000');

    const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toContain(LINKS.synapsrSite);
    expect(hrefs).toContain(LINKS.synapsr);
    expect(hrefs).toContain(LINKS.lumySite);
    expect(hrefs).toContain(LINKS.lumyRadio);
    expect(hrefs).toContain(LINKS.lumyCloud);
    expect(hrefs).toContain(LINKS.synapseBreton);
    expect(hrefs).toContain(LINKS.selaou);
  });

  it('renders EN copy cleanly', () => {
    const { container } = render(<AboutSection locale="en" />);
    const section = container.querySelector('section#about');
    expect(section?.textContent).toContain('Built by Synapsr and Lumy, in Brest.');
    expect(section?.textContent).toContain('Explore synapse.radios.bzh');
    expect(section?.textContent).toContain('Annotate on Selaou');
  });
});
