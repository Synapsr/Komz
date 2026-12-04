/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import caddyfile from '../../Caddyfile?raw';
import nixpacksToml from '../../nixpacks.toml?raw';

function hasBalancedBraces(content: string): boolean {
  let depth = 0;
  for (const ch of content) {
    if (ch === '{') depth += 1;
    if (ch === '}') depth -= 1;
    if (depth < 0) return false;
  }
  return depth === 0;
}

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

      expect(setup).toContain('nixpkgsArchive = "e6f23dc08d3624daab7094b701aa3954923c6bbb"');
      expect(setup).toContain('nixPkgs');
      expect(setup).toContain('"nodejs_22"');
      expect(setup).toContain('"caddy"');
      expect(setup).not.toContain('"pnpm"');

      expect(install).toContain('dependsOn');
      expect(install).toContain('"setup"');
      expect(install).toContain('npm install -g pnpm@12.23.0');
      expect(install).toContain('pnpm install --frozen-lockfile');
      expect(install.indexOf('npm install -g pnpm@12.23.0')).toBeLessThan(
        install.indexOf('pnpm install --frozen-lockfile')
      );

      expect(build).toContain('dependsOn');
      expect(build).toContain('"install"');
      expect(build).toContain('pnpm run build');

      expect(start).toContain('caddy run --config Caddyfile --adapter caddyfile');
    });

    it('has valid section headers and balanced brackets/quotes', () => {
      const lines = nixpacksToml
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith('#'));

      for (const line of lines) {
        if (line.startsWith('[')) {
          expect(line, `invalid TOML header: ${line}`).toMatch(/^\[[a-zA-Z0-9_.-]+\]$/);
        } else {
          expect(line, `expected key = value: ${line}`).toMatch(/^[a-zA-Z0-9_-]+\s*=\s*.+$/);
          const doubleQuotes = (line.match(/"/g) ?? []).length;
          expect(doubleQuotes % 2, `unbalanced quotes in: ${line}`).toBe(0);
        }
      }
    });
  });

  describe('Caddyfile', () => {
    it('has balanced braces and container-safe global options', () => {
      expect(caddyfile.trim().length).toBeGreaterThan(0);
      expect(hasBalancedBraces(caddyfile)).toBe(true);
      expect(caddyfile).toContain('admin off');
      expect(caddyfile).toContain('persist_config off');
      expect(caddyfile).toContain('auto_https off');
    });

    it('listens on dynamic PORT with fallback to 80 and serves dist/', () => {
      expect(caddyfile).toContain(':{$PORT:80} {');
      expect(caddyfile).toContain('root * dist');
      expect(caddyfile).toContain('encode zstd gzip');
      expect(caddyfile).toContain('try_files {path} /index.html');
      expect(caddyfile).toContain('file_server');
    });

    it('sets security headers and immutable caching for assets and fonts', () => {
      expect(caddyfile).toContain('X-Content-Type-Options "nosniff"');
      expect(caddyfile).toContain('Referrer-Policy "strict-origin-when-cross-origin"');
      expect(caddyfile).toContain('/assets/*');
      expect(caddyfile).toContain('/fonts/*');
      expect(caddyfile).toContain('Cache-Control "public, max-age=31536000, immutable"');
    });
  });
});
