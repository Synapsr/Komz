import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { AboutSection } from '../components/AboutSection';
import { LINKS, t } from '../i18n/translations';
import { resolveRoute } from '../lib/router';

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem('komz-web-locale', 'fr');
  window.history.replaceState(null, '', '/');
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AboutSection', () => {
  it('renders FR copy, CTA to /fr/about/, and all verified partner and initiative links', () => {
    const { container } = render(<AboutSection locale="fr" />);
    const section = container.querySelector('section#about');
    expect(section).not.toBeNull();
    expect(section?.textContent).toContain('Porté par Synapsr et Lumy, à Brest.');
    expect(section?.textContent).toContain('27 000');

    const cta = container.querySelector('[data-about-page-cta]');
    expect(cta?.getAttribute('href')).toBe('/fr/about/');

    const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('/fr/about/');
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
    expect(section?.textContent).toContain('synapse.radios.bzh');
    expect(section?.textContent).toContain('Annotate on Selaou');
    expect(container.querySelector('[data-about-page-cta]')?.getAttribute('href')).toBe(
      '/en/about/'
    );
  });
});

describe('AboutPage (/fr/about/, /br/about/, /en/about/)', () => {
  it('resolves canonical about routes and aliases (/about, /qui-sommes-nous, /a-propos, /diwar-benn)', () => {
    expect(resolveRoute('/fr/about/')).toEqual({
      route: 'about',
      locale: 'fr',
      canonicalPath: '/fr/about/',
      isRoot: false,
    });
    expect(resolveRoute('/br/about/')).toEqual({
      route: 'about',
      locale: 'br',
      canonicalPath: '/br/about/',
      isRoot: false,
    });
    expect(resolveRoute('/en/about/')).toEqual({
      route: 'about',
      locale: 'en',
      canonicalPath: '/en/about/',
      isRoot: false,
    });
    expect(resolveRoute('/about')).toEqual({
      route: 'about',
      locale: null,
      canonicalPath: '/fr/about/',
      isRoot: false,
    });
    expect(resolveRoute('/qui-sommes-nous')).toEqual({
      route: 'about',
      locale: null,
      canonicalPath: '/fr/about/',
      isRoot: false,
    });
    expect(resolveRoute('/a-propos/')).toEqual({
      route: 'about',
      locale: null,
      canonicalPath: '/fr/about/',
      isRoot: false,
    });
    expect(resolveRoute('/diwar-benn')).toEqual({
      route: 'about',
      locale: null,
      canonicalPath: '/fr/about/',
      isRoot: false,
    });
    expect(resolveRoute('/br/diwar-benn/')).toEqual({
      route: 'about',
      locale: 'br',
      canonicalPath: '/br/about/',
      isRoot: false,
    });
  });

  it('normalizes /qui-sommes-nous to /fr/about/, renders the team photo, 3-step story, commitments, and 4 ecosystem cards', async () => {
    window.history.replaceState(null, '', '/qui-sommes-nous');
    const { container } = render(<App />);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/fr/about/');
      expect(document.title).toBe(t('fr', 'aboutPage.meta.title'));
    });

    const page = container.querySelector('[data-about-page]');
    expect(page).not.toBeNull();

    // Active nav state in header
    const activeHeaderLink = container.querySelector('header a[href="/fr/about/"]');
    expect(activeHeaderLink?.getAttribute('aria-current')).toBe('page');

    // Official team photo with explicit 1200x798 dimensions
    const teamImg = page?.querySelector('img[src="/images/team.jpg"]');
    expect(teamImg).not.toBeNull();
    expect(teamImg?.getAttribute('width')).toBe('1200');
    expect(teamImg?.getAttribute('height')).toBe('798');

    // Editorial human copy & Diwan complementarity
    const text = page?.textContent ?? '';
    expect(text).toContain('Des passionnés de tech, attachés à leur langue.');
    expect(text).toContain('L’équipe à Brest — Synapsr & Lumy');
    expect(text).toContain('Diwan');
    expect(text).toContain('SMS');

    // Editorial founder's letter, manifesto pull-quote, 3 commitments, 4 ecosystem cards, and compact footer (no duplicate bottom CTA)
    expect(page?.querySelector('[data-editorial-letter]')).not.toBeNull();
    expect(page?.querySelector('[data-manifesto]')).not.toBeNull();
    expect(page?.querySelectorAll('[data-story-step]')).toHaveLength(3);
    expect(page?.querySelectorAll('[data-commitment]')).toHaveLength(3);
    expect(page?.querySelectorAll('[data-ecosystem-card]')).toHaveLength(4);
    expect(container.querySelector('footer')?.getAttribute('data-footer-mode')).toBe('compact');
    expect(container.querySelector('footer [data-footer-full-cta]')).toBeNull();
  });

  it('switches AboutPage cleanly between FR, BR, and EN', async () => {
    window.history.replaceState(null, '', '/fr/about/');
    const { container, getAllByRole } = render(<App />);

    fireEvent.click(getAllByRole('link', { name: 'BR' })[0]);
    await waitFor(() => {
      expect(window.location.pathname).toBe('/br/about/');
      expect(document.title).toBe(t('br', 'aboutPage.meta.title'));
    });
    expect(container.textContent).toContain('Tud tomm ouzh an deknologiezh, stag ouzh o yezh.');
    expect(container.textContent).toContain('Diwan');

    fireEvent.click(getAllByRole('link', { name: 'EN' })[0]);
    await waitFor(() => {
      expect(window.location.pathname).toBe('/en/about/');
      expect(document.title).toBe(t('en', 'aboutPage.meta.title'));
    });
    expect(container.textContent).toContain('Tech builders who care about their language.');
    expect(container.textContent).toContain('Diwan');
  });
});
