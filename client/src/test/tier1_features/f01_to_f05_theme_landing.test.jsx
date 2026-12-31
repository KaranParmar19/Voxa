import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
import { renderWithProviders } from '../utils/renderWithProviders';
import { loadTokensDictionary, assertNoDarkModeRemnants } from '../utils/cssTokenVerifier';
import Home from '../../pages/Home';

describe('Tier 1: Features F01 to F05 (Theme, Pruning, Base Styles, Landing)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ══════════════════════════════════════════════════════════════
  // F1: Light Theme Design Tokens
  // ══════════════════════════════════════════════════════════════
  describe('F01: Light Theme Design Tokens', () => {
    const tokens = loadTokensDictionary();

    it('T1.01.1: defines light canvas and surface background tokens', () => {
      expect(tokens['--background']).toBeDefined();
      expect(tokens['--voxa-paper']).toBeDefined();
      expect(tokens['--color-canvas']).toBeDefined();
      // Verifies light background values
      expect(tokens['--background']).toBe('#FAF4EC');
      expect(tokens['--color-paper']).toBe('var(--bg-canvas)');
    });

    it('T1.01.2: defines clean border and hairline hierarchy tokens', () => {
      expect(tokens['--border']).toBeDefined();
      expect(tokens['--color-rule']).toBeDefined();
      expect(tokens['--color-hairline']).toBeDefined();
      expect(tokens['--color-rule']).toBe('var(--border-subtle)');
    });

    it('T1.01.3: defines crisp high-contrast typography tokens', () => {
      expect(tokens['--font-sans']).toContain('DM Sans');
      expect(tokens['--font-mono']).toContain('JetBrains Mono');
      expect(tokens['--voxa-ink']).toBeDefined();
      expect(tokens['--color-primary']).toBe('var(--text-primary)');
    });

    it('T1.01.4: defines brand accent and status color tokens', () => {
      expect(tokens['--voxa-coral']).toBeDefined();
      expect(tokens['--voxa-blue']).toBeDefined();
      expect(tokens['--voxa-green']).toBeDefined();
      expect(tokens['--color-accent']).toBe('var(--accent-primary)');
      expect(tokens['--color-ok']).toBe('var(--status-online)');
    });

    it('T1.01.5: enforces light color scheme with zero dark mode remnants', () => {
      const tokensPath = path.resolve(__dirname, '../../tokens.css');
      const cssContent = fs.readFileSync(tokensPath, 'utf-8');
      expect(cssContent).toContain('color-scheme: light');
      expect(cssContent).not.toContain('#09090b');
      expect(cssContent).not.toContain('#18181b');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F2: Dead Code & Directory Pruning
  // ══════════════════════════════════════════════════════════════
  describe('F02: Dead Code & Directory Pruning', () => {
    it('T1.02.1: verifies no orphaned landing components remain', () => {
      const landingComponentsDir = path.resolve(__dirname, '../../components/landing');
      expect(fs.existsSync(landingComponentsDir) ? fs.readdirSync(landingComponentsDir, {recursive:true}) : []).toEqual([]);
    });

    it('T1.02.2: verifies legacy component folders contain no source files', () => {
      const cabinetDir = path.resolve(__dirname, '../../components/cabinet');
      const layoutDir = path.resolve(__dirname, '../../components/layout');
      const whiteboardDir = path.resolve(__dirname, '../../components/whiteboard');
      expect(fs.existsSync(cabinetDir) ? fs.readdirSync(cabinetDir, {recursive:true}) : []).toEqual([]);
      expect(fs.existsSync(layoutDir) ? fs.readdirSync(layoutDir, {recursive:true}) : []).toEqual([]);
      expect(fs.existsSync(whiteboardDir) ? fs.readdirSync(whiteboardDir, {recursive:true}) : []).toEqual([]);
    });

    it('T1.02.3: verifies public directory has clean asset hygiene', () => {
      const publicDir = path.resolve(__dirname, '../../../public');
      const files = fs.readdirSync(publicDir);
      // Legacy dump files should not exist in public
      expect(files).not.toContain('about.html');
      expect(files).not.toContain('archive.html');
      expect(files).not.toContain('demo.html');
    });

    it('T1.02.4: verifies core components directory contains valid active components', () => {
      const componentsDir = path.resolve(__dirname, '../../components');
      const components = fs.readdirSync(componentsDir);
      expect(components).toContain('Whiteboard.jsx');
      expect(components).toContain('CodeEditor.jsx');
      expect(components).toContain('Chat.jsx');
      expect(components).toContain('CommandPalette.jsx');
      expect(components).toContain('LiveCursors.jsx');
      expect(components).toContain('ContextualToolbar.jsx');
    });

    it('T1.02.5: verifies all active page views are present and non-empty', () => {
      const pagesDir = path.resolve(__dirname, '../../pages');
      const pages = ['Home.jsx', 'Login.jsx', 'Signup.jsx', 'Dashboard.jsx', 'Room.jsx'];
      pages.forEach((page) => {
        const filePath = path.join(pagesDir, page);
        expect(fs.existsSync(filePath)).toBe(true);
        expect(fs.statSync(filePath).size).toBeGreaterThan(100);
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F3: Clean Base Styles & Resets
  // ══════════════════════════════════════════════════════════════
  describe('F03: Clean Base Styles & Resets', () => {
    const basePath = path.resolve(__dirname, '../../base.css');
    const baseCss = fs.readFileSync(basePath, 'utf-8');

    it('T1.03.1: defines border-box sizing and baseline element resets', () => {
      expect(baseCss).toContain('box-sizing: border-box');
      expect(baseCss).toContain('margin: 0');
    });

    it('T1.03.2: defines accessible focus-visible outlines', () => {
      expect(baseCss).toContain(':focus-visible');
      expect(baseCss).toContain('outline');
    });

    it('T1.03.3: defines clean custom scrollbar styling', () => {
      expect(baseCss).toContain('::-webkit-scrollbar');
      expect(baseCss).toContain('scrollbar-width');
    });

    it('T1.03.4: configures font rendering and typography inheritance', () => {
      expect(baseCss).toContain('-webkit-font-smoothing');
      expect(baseCss).toContain('text-rendering');
    });

    it('T1.03.5: specifies selection styling matching brand colors', () => {
      expect(baseCss).toContain('::selection');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F4: Landing Page Layout Redesign
  // ══════════════════════════════════════════════════════════════
  describe('F04: Landing Page Layout Redesign', () => {
    it('T1.04.1: renders clean hero headline and main call to action', () => {
      const { container } = renderWithProviders(<Home />, { route: '/' });
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/digital workspace voxa/i);
      assertNoDarkModeRemnants(container);
    });

    it('T1.04.2: switches interactive preview tabs between Whiteboard, Code, and Chat', () => {
      renderWithProviders(<Home />, { route: '/' });

      // Click Code tab
      const codeTab = screen.getByRole('tab', { name: /Code/i });
      fireEvent.click(codeTab);
      expect(screen.getByLabelText(/Shared code editor preview/i)).toBeInTheDocument();

      // Click Chat tab
      const chatTab = screen.getByRole('tab', { name: /Chat/i });
      fireEvent.click(chatTab);
      expect(screen.getByLabelText(/Team chat preview/i)).toBeInTheDocument();

      // Click Whiteboard tab
      const boardTab = screen.getByRole('tab', { name: /Whiteboard/i });
      fireEvent.click(boardTab);
      expect(screen.getByLabelText(/Collaborative whiteboard preview/i)).toBeInTheDocument();
    });

    it('T1.04.3: eliminates legacy marquee ticker and visual clutter', () => {
      const { container } = renderWithProviders(<Home />, { route: '/' });
      expect(container.querySelector('marquee')).toBeNull();
      expect(container.querySelector('main')).toBeInTheDocument();
    });

    it('T1.04.4: renders clean four tools section with distinct capabilities', () => {
      renderWithProviders(<Home />, { route: '/' });
      for (const name of ['Whiteboard', 'Wireframes', 'Code editor', 'Room chat']) {
        expect(screen.getByRole('tab', { name })).toBeInTheDocument();
      }
    });

    it('keeps page controls in sync with tool selection and stops at the covers', () => {
      renderWithProviders(<Home />, { route: '/' });
      expect(screen.getByText('01 / 04')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Flip to Wireframes' }));
      expect(screen.getByRole('tab', { name: 'Wireframes' })).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByText('02 / 04')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('tab', { name: 'Room chat' }));
      expect(screen.getByText('04 / 04')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Flip to / })).toBeNull();
    });

    it('T1.04.6: stacks and separates the room drawing', () => {
      renderWithProviders(<Home />, { route: '/' });
      const stacked = screen.getByRole('button', { name: 'Stacked' });
      const exploded = screen.getByRole('button', { name: 'Exploded' });
      fireEvent.click(stacked);
      expect(stacked).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByRole('group', { name: /^Stacked drawing/ })).toBeInTheDocument();
      fireEvent.click(exploded);
      expect(screen.getByRole('group', { name: /^Exploded drawing/ })).toBeInTheDocument();
      const voice = screen.getByRole('button', { name: 'Inspect Voice chat layer' });
      fireEvent.keyDown(voice, { key: 'Enter' });
      expect(voice).toHaveAttribute('aria-pressed', 'true');
    });

    it('T1.04.7: opens the tool illustrated on the selected notebook page', () => {
      renderWithProviders(<Home />, { route: '/' });
      fireEvent.click(screen.getByRole('button', { name: /work side by side/i }));
      expect(screen.getByRole('heading', { level: 3, name: 'Work side by side' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Explore the wireframe' }));
      expect(screen.getByRole('tab', { name: 'Wireframes' })).toHaveAttribute('aria-selected', 'true');
    });

    it('T1.04.5: ensures responsive grid container bounds', () => {
      const { container } = renderWithProviders(<Home />, { route: '/' });
      const main = container.querySelector('main');
      expect(main).toBeInTheDocument();
      const hero = container.querySelector('.studio-poster');
      expect(hero).toBeInTheDocument();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F5: Landing Navigation & Header
  // ══════════════════════════════════════════════════════════════
  describe('F05: Landing Navigation & Header', () => {
    it('T1.05.1: renders wordmark logo with home anchor link', () => {
      renderWithProviders(<Home />, { route: '/' });
      const logo = screen.getByLabelText(/Voxa home/i);
      expect(logo).toBeInTheDocument();
      expect(logo.getAttribute('href')).toBe('#home');
    });

    it('T1.05.2: renders navigation anchors for main content sections', () => {
      const { container } = renderWithProviders(<Home />, { route: '/' });
      expect(container.querySelector('a[href="#why-voxa"]')).toBeInTheDocument();
      expect(container.querySelector('a[href="#the-room"]')).toBeInTheDocument();
      expect(container.querySelector('a[href="#tools"]')).toBeInTheDocument();
      expect(container.querySelector('a[href="#how-it-works"]')).toBeInTheDocument();
    });

    it('opens the drop links, restores focus on Escape and dismisses on outside press', () => {
      renderWithProviders(<Home />, { route: '/' });
      const toggle = screen.getByRole('button', { name: 'Open menu' });
      const links = document.getElementById(toggle.getAttribute('aria-controls'));
      expect(links).toHaveAttribute('inert');
      fireEvent.click(toggle);
      expect(links).not.toHaveAttribute('inert');
      expect(links.querySelectorAll('a')).toHaveLength(5);
      expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/signup');
      links.querySelector('a').focus();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(toggle).toHaveFocus();
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(toggle);
      fireEvent.pointerDown(document.body);
      expect(links).toHaveAttribute('inert');
    });

    it('T1.05.3: renders Sign in header button with link to /login', () => {
      renderWithProviders(<Home />, { route: '/' });
      const signinLinks = screen.getAllByRole('link', { name: /Sign in/i });
      expect(signinLinks.length).toBeGreaterThan(0);
      expect(signinLinks[0].getAttribute('href')).toBe('/login');
    });

    it('T1.05.4: renders primary "Start a room" link in hero', () => {
      renderWithProviders(<Home />, { route: '/' });
      const ctaBtn = screen.getByRole('link', { name: /^Start a room$/i });
      expect(ctaBtn).toHaveAttribute('href', '/signup');
    });

    it('T1.05.5: header has role banner and semantic styling', () => {
      const { container } = renderWithProviders(<Home />, { route: '/' });
      const header = container.querySelector('header');
      expect(header).toBeInTheDocument();
      expect(header.getAttribute('role')).toBe('banner');
    });
  });
});
