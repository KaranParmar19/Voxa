import { describe, it, expect } from 'vitest';
import { boardPaths, fitBoard, linkPath } from '../utils/boardLinks';

const node = (id, x, y, matrix = [1, 0, 0, 1]) => ({
    id, width: 100, height: 40,
    getCenterPoint: () => ({ x, y }),
    calcTransformMatrix: () => matrix,
    getBoundingRect: () => ({ left: x - 50, top: y - 20, width: 100, height: 40 }),
});

describe('board links', () => {
    it('uses the current scene positions, including scale and rotation', () => {
        const a = node('a', 0, 0);
        expect(linkPath(a, node('b', 200, 0))).toMatch(/^M54 0 L145 0 /);
        expect(linkPath(a, node('b', 0, 200))).toMatch(/^M0 24 L0 175 /);
        expect(linkPath(a, node('b', 0, 200, [0, 2, -1, 0]))).toMatch(/^M0 24 L0 95 /);
    });

    it('reconstructs links in either load order and hides missing or overlapping endpoints', () => {
        const a = { ...node('a', 0, 0), links: ['b'] };
        const b = node('b', 200, 0);
        expect(boardPaths([a])).toBe('');
        expect(boardPaths([b,a])).toBe(linkPath(a,b));
        expect(boardPaths([a, node('b', 10, 5)])).toBe('');
    });

    it.each([[390, 700], [930, 530], [1600, 940]])('keeps both ends visible at %i by %i', (w, h) => {
        const nodes = [node('a', -100, 0), node('b', 730, 390)];
        const view = fitBoard({getWidth: () => w, getHeight: () => h}, nodes);
        expect(view.offsetX - 150*view.zoom).toBeGreaterThan(68);
        expect(view.offsetX + 780*view.zoom).toBeLessThan(w);
        expect(view.offsetY + 410*view.zoom).toBeLessThan(h - 80);
    });
});
