/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import nixpacksToml from '../../nixpacks.toml?raw';

const caddyfiles = import.meta.glob('/[Cc]addyfile*', { query: '?raw' });

function getTomlSection(content: string, header: string): string {
  const escaped = header.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = content.match(new RegExp(`\\[${escaped}\\]([\\s\\S]*?)(?=\\n\\[|$)`));
  return match ? match[1] : '';
}

describe('deployment configuration', () => {
  describe('nixpacks.toml', () => {
    it('disables implicit provider auto-detection and does not force NIXPACKS_NO_CACHE', () => {
      expect(nixpacksToml.trim().length).toBeGreaterThan(0);
      expect(nixpacksToml).toMatch(/^providers\s*=\s*\[\s*\]/m);
      expect(nixpacksToml).not.toContain('NIXPACKS_NO_CACHE');
    });

    it('declares variables and setup, install, build, and start phases coherently', () => {
      const variables = getTomlSection(nixpacksToml, 'variables');
      const setup = getTomlSection(nixpacksToml, 'phases.setup');
      const install = getTomlSection(nixpacksToml, 'phases.install');
      const build = getTomlSection(nixpacksToml, 'phases.build');
      const start = getTomlSection(nixpacksToml, 'start');

      expect(variables).toContain('CI = "true"');
      expect(variables).not.toContain('NPM_CONFIG_PREFIX');

      expect(setup).toContain('nixpkgsArchive = "e6f23dc08d3624daab7094b701aa3954923c6bbb"');
      expect(setup).toContain('nixPkgs = ["nodejs_22"]');
      expect(setup).not.toContain('paths');
      expect(setup).not.toContain('"caddy"');
      expect(setup).not.toContain('"pnpm"');

      expect(install).toContain('dependsOn = ["setup"]');
      expect(install).toContain(
        '"mkdir -p /opt/komz-tools && npm install --prefix /opt/komz-tools pnpm@12.23.0 serve"'
      );
      expect(install).toContain(
        '"/opt/komz-tools/node_modules/.bin/pnpm install --frozen-lockfile"'
      );
      expect(install).not.toContain(' -g ');
      expect(install.indexOf('npm install --prefix /opt/komz-tools pnpm@12.23.0 serve')).toBeLessThan(
        install.indexOf('/opt/komz-tools/node_modules/.bin/pnpm install --frozen-lockfile')
      );

      expect(build).toContain('dependsOn = ["install"]');
      expect(build).toContain('"/opt/komz-tools/node_modules/.bin/pnpm run build"');

      expect(start).toContain(
        'cmd = "/opt/komz-tools/node_modules/.bin/serve -s dist -l tcp://0.0.0.0:${PORT:-80}"'
      );
      expect(start.toLowerCase()).not.toContain('caddy');
    });

    it('has valid section headers, balanced brackets, and balanced quotes', () => {
      const lines = nixpacksToml
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith('#'));

      let arrayDepth = 0;

      for (const line of lines) {
        const doubleQuotes = (line.match(/"/g) ?? []).length;
        expect(doubleQuotes % 2, `unbalanced quotes in: ${line}`).toBe(0);

        if (arrayDepth > 0) {
          if (line === ']') {
            arrayDepth -= 1;
          } else {
            expect(line, `expected quoted array item: ${line}`).toMatch(/^"[^"]+",?$/);
          }
          continue;
        }

        if (line.startsWith('[')) {
          expect(line, `invalid TOML header: ${line}`).toMatch(/^\[[a-zA-Z0-9_.-]+\]$/);
        } else {
          expect(line, `expected key = value: ${line}`).toMatch(/^[a-zA-Z0-9_-]+\s*=\s*.+$/);
          const opens = (line.match(/\[/g) ?? []).length;
          const closes = (line.match(/\]/g) ?? []).length;
          arrayDepth += opens - closes;
          expect(arrayDepth, `negative bracket depth at: ${line}`).toBeGreaterThanOrEqual(0);
        }
      }

      expect(arrayDepth).toBe(0);
    });
  });

  it('does not include a Caddyfile', () => {
    expect(Object.keys(caddyfiles)).toHaveLength(0);
  });
});
