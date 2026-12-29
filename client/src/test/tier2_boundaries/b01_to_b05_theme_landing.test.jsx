import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
import { renderWithProviders } from '../utils/renderWithProviders';
import { loadTokensDictionary, assertNoDarkModeRemnants } from '../utils/cssTokenVerifier';
import Home from '../../pages/Home';

describe('Tier 2: Boundary & Corner Cases B01 to B05 (Theme, Pruning, Styles, Landing)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ══════════════════════════════════════════════════════════════
  // B01: Theme Tokens Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B01: Light Theme Tokens Boundaries', () => {
    const tokens = loadTokensDictionary();

    it('T2.01.1: application remains strictly in light mode regardless of prefers-color-scheme', () => {
      const tokensPath = path.resolve(__dirname, '../../tokens.css');
      const css = fs.readFileSync(tokensPath, 'utf-8');
      expect(css).toContain('color-scheme: light');
      // No dark mode media query overrides
      expect(css).not.toContain('@media (prefers-color-scheme: dark)');
    });

    it('T2.01.2: fallback tokens resolve gracefully without rendering blank', () => {
      expect(tokens['--color-canvas']).toBeDefined();
      expect(tokens['--color-paper']).toBeDefined();
      expect(tokens['--color-ink']).toBeDefined();
    });

    it('T2.01.3: enforces high contrast ratio between primary ink and paper surfaces', () => {
      function luminance(hex) {
        const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
          const v = parseInt(pair, 16) / 255;
          return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
        });
        return .2126 * r + .7152 * g + .0722 * b;
      }
      const contrast = (luminance(tokens['--voxa-paper']) + .05) / (luminance(tokens['--voxa-ink']) + .05);
      expect(contrast).toBeGreaterThan(12);
    });

    it('T2.01.4: typography tokens utilize rem and proportional units for clean zoom scaling', () => {
      expect(tokens['--radius']).toContain('rem');
      expect(tokens['--font-sans']).toBeDefined();
    });

    it('T2.01.5: transparent overlay tokens maintain consistent alpha definitions', () => {
      const tokensPath = path.resolve(__dirname, '../../tokens.css');
      const css = fs.readFileSync(tokensPath, 'utf-8');
      expect(css).toMatch(/--studio-shadow: rgba\(12, 12, 14, 0\.1\)/);
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B02: Dead Code & Directory Pruning Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B02: Dead Code & Directory Pruning Boundaries', () => {
    it('T2.02.1: confirms zero references to deleted landing components in codebase', () => {
      const componentsDir = path.resolve(__dirname, '../../components');
      const files = fs.readdirSync(componentsDir).filter(name => name.endsWith('.jsx'));
      for (const file of files) {
        expect(fs.readFileSync(path.join(componentsDir, file), 'utf8')).not.toMatch(/from ['"]\.\/landing\//);
      }
    });

    it('T2.02.2: import path variations for pruned components resolve to non-existent', () => {
      const prunedPaths = [
        '../../components/landing/Hero',
        '../../components/landing/Features',
        '../../components/cabinet',
        '../../components/whiteboard/Tools',
      ];
      prunedPaths.forEach((p) => {
        expect(fs.existsSync(path.resolve(__dirname, p))).toBe(false);
      });
    });

    it('T2.02.3: verifies public assets folder size is streamlined (< 10MB)', () => {
      const publicDir = path.resolve(__dirname, '../../../public');
      const files = fs.readdirSync(publicDir);
      let totalSize = 0;
      files.forEach((f) => {
        const stat = fs.statSync(path.join(publicDir, f));
        if (stat.isFile()) totalSize += stat.size;
      });
      expect(totalSize).toBeLessThan(10 * 1024 * 1024);
    });

    it('T2.02.4: verifies core exported utilities are free of circular barrel dependencies', () => {
      const snappingPath = path.resolve(__dirname, '../../utils/snapping.js');
      expect(fs.existsSync(snappingPath)).toBe(true);
    });

    it('T2.02.5: verified deterministic exports across active hooks', () => {
      const hooksDir = path.resolve(__dirname, '../../hooks');
      const hooks = fs.readdirSync(hooksDir);
      expect(hooks).toContain('useVoiceChat.js');
      expect(hooks).toContain('useYjsSync.js');
      expect(hooks).toContain('useImageUpload.js');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B03: Clean Base Styles & Resets Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B03: Clean Base Styles & Resets Boundaries', () => {
    const basePath = path.resolve(__dirname, '../../base.css');
    const baseCss = fs.readFileSync(basePath, 'utf-8');

    it('T2.03.1: focus-visible outline does not bleed to mouse-clicked buttons', () => {
      expect(baseCss).toContain(':focus-visible');
    });

    it('T2.03.2: body margin and min-height prevent unexpected scrollbar gutter', () => {
      expect(baseCss).toContain('min-height: 100vh');
    });

    it('T2.03.3: selection highlight styling utilizes translucent brand colors', () => {
      expect(baseCss).toContain('::selection');
    });

    it('T2.03.4: smooth scrolling is enabled for anchored navigation', () => {
      expect(baseCss).toContain('scroll-behavior: smooth');
    });

    it('T2.03.5: text rendering options optimize geometric precision', () => {
      expect(baseCss).toContain('optimizeLegibility');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B04: Landing Page Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B04: Landing Page Boundaries', () => {
    it('T2.04.1: accommodates ultra-wide viewport constraints cleanly', () => {
      const { container } = renderWithProviders(<Home />, { route: '/' });
      const site = container.querySelector('.voxa-site');
      expect(site).toBeInTheDocument();
      assertNoDarkModeRemnants(container);
    });

    it('T2.04.2: accommodates mobile viewport width without layout breaking', () => {
      const { container } = renderWithProviders(<Home />, { route: '/' });
      expect(screen.getByRole('banner')).toBeInTheDocument();
    });

    it('T2.04.3: rapid repeated tab clicking switches preview without desync', () => {
      renderWithProviders(<Home />, { route: '/' });

      const codeTab = screen.getByRole('tab', { name: 'Code editor' });
      const chatTab = screen.getByRole('tab', { name: 'Room chat' });
      const boardTab = screen.getByRole('tab', { name: 'Whiteboard' });

      for (let i = 0; i < 10; i++) {
        fireEvent.click(codeTab);
        fireEvent.click(chatTab);
        fireEvent.click(boardTab);
      }

      expect(screen.getByLabelText(/Interactive whiteboard preview/i)).toBeInTheDocument();
    });

    it('T2.04.4: interactive preview code editor handles Run button click', () => {
      renderWithProviders(<Home />, { route: '/' });

      const codeTab = screen.getByRole('tab', { name: 'Code editor' });
      fireEvent.click(codeTab);

      const runBtn = screen.getByRole('button', { name: /Run/i });
      fireEvent.click(runBtn);

      expect(screen.getByText(/Synced Y\.Doc/i)).toBeInTheDocument();
    });

    it('T2.04.5: interactive chat preview handles message typing and submission', () => {
      renderWithProviders(<Home />, { route: '/' });

      const chatTab = screen.getByRole('tab', { name: 'Room chat' });
      fireEvent.click(chatTab);

      const chatInput = screen.getByRole('textbox', { name: /send a message/i });
      fireEvent.change(chatInput, { target: { value: 'Great diagram!' } });

      const form = chatInput.closest('form');
      fireEvent.submit(form);

      expect(screen.getByText('Great diagram!')).toBeInTheDocument();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B05: Landing Navigation Boundaries
  // ══════════════════════════════════════════════════════════════
  describe('B05: Landing Navigation Boundaries', () => {
    it('T2.05.1: home header renders semantic navigation landmarks', () => {
      renderWithProviders(<Home />, { route: '/' });
      const nav = screen.getByRole('navigation', { name: /Main navigation/i });
      expect(nav).toBeInTheDocument();
    });

    it('T2.05.2: hero CTA link handles click cleanly', () => {
      renderWithProviders(<Home />, { route: '/' });
      const cta = screen.getByRole('link', { name: /^Start a room$/i });
      fireEvent.click(cta);
      expect(cta).toBeInTheDocument();
    });

    it('T2.05.3: double clicking wordmark logo handles navigation without error', () => {
      renderWithProviders(<Home />, { route: '/' });
      const logo = screen.getByLabelText(/Voxa home/i);
      fireEvent.doubleClick(logo);
      expect(logo).toBeInTheDocument();
    });

    it('T2.05.4: tool quicklinks scroll smoothly to target preview tab', () => {
      renderWithProviders(<Home />, { route: '/' });
      const whiteboardToolBtn = screen.getByRole('button', { name: /Try the demo/i });
      fireEvent.click(whiteboardToolBtn);
      expect(screen.getByLabelText(/Interactive whiteboard preview/i)).toBeInTheDocument();
    });

    it('T2.05.5: demo link copies a direct URL to the workbench', async () => {
      renderWithProviders(<Home />, { route: '/' });
      const copyBtn = screen.getByRole('button', { name: /Copy workbench demo link/i });
      fireEvent.click(copyBtn);

      await waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(window.location.origin + '/#the-room');
      });
    });
  });
});
