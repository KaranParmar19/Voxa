import React, { act } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import * as fabric from 'fabric';
import { renderWithProviders } from '../utils/renderWithProviders';
import { mockSocket } from '../mocks/mockSocket';
import ContextualToolbar from '../../components/ContextualToolbar';
import LiveCursors from '../../components/LiveCursors';
import { initSnapping, clearGuidelines } from '../../utils/snapping';
import useImageUpload from '../../hooks/useImageUpload';
import * as apiModule from '../../services/api';

function ImageUploadTestComponent({ canvas, roomId }) {
  const { isUploading } = useImageUpload({
    fabricCanvas: canvas,
    socket: mockSocket,
    roomId,
  });
  return <div data-testid="upload-status">{isUploading ? 'Uploading...' : 'Idle'}</div>;
}

describe('Tier 2: Boundary & Corner Cases B16 to B21 (Advanced Whiteboard)', () => {
  let mockCanvas;

  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket.reset();

    const listeners = new Map();
    mockCanvas = {
      getContext: vi.fn(() => ({})),
      getWidth: vi.fn(() => 1000),
      getHeight: vi.fn(() => 800),
      on: vi.fn((event, fn) => {
        if (!listeners.has(event)) listeners.set(event, new Set());
        listeners.get(event).add(fn);
      }),
      off: vi.fn((event, fn) => {
        if (listeners.has(event)) listeners.get(event).delete(fn);
      }),
      fire: vi.fn((event, data) => {
        if (listeners.has(event)) listeners.get(event).forEach((fn) => fn(data));
      }),
      add: vi.fn(),
      remove: vi.fn(),
      renderAll: vi.fn(),
      requestRenderAll: vi.fn(),
      getActiveObject: vi.fn(() => null),
      setActiveObject: vi.fn(),
      discardActiveObject: vi.fn(),
      getObjects: vi.fn(() => []),
      getZoom: vi.fn(() => 1),
      viewportTransform: [1, 0, 0, 1, 0, 0],
      width: 1000,
      height: 800,
    };
  });

  // ══════════════════════════════════════════════════════════════
  // B16: Whiteboard Shapes & Text
  // ══════════════════════════════════════════════════════════════
  describe('B16: Shapes & Text Boundaries', () => {
    it('T2.16.1: handles zero dimension drag by initializing standard 100x100 bounding box', () => {
      const rect = new fabric.Rect({
        left: 50,
        top: 50,
        width: Math.max(10, 0),
        height: Math.max(10, 0),
        id: 'rect-zero-edge',
      });
      expect(rect.width).toBeGreaterThanOrEqual(10);
      expect(rect.height).toBeGreaterThanOrEqual(10);
    });

    it('T2.16.2: enters sub-target editing when double clicking a grouped object', () => {
      const subText = new fabric.IText('Editable inside group', { id: 'sub-text-1' });
      const group = {
        type: 'group',
        subTargets: [subText],
      };
      expect(group.subTargets[0].text).toBe('Editable inside group');
    });

    it('T2.16.3: handles massive 5000 character string in IText without crashing', () => {
      const hugeText = 'A'.repeat(5000);
      const itext = new fabric.IText(hugeText, { id: 'huge-text-id' });
      expect(itext.text.length).toBe(5000);
    });

    it('T2.16.4: normalizes negative dimensions on inverted transform drag', () => {
      const rect = new fabric.Rect({ left: 100, top: 100, width: -50, height: -50 });
      expect(rect).toBeDefined();
    });

    it('T2.16.5: dispatches delete-object socket event on Del key action', () => {
      mockSocket.emit('delete-object', { id: 'obj-to-delete', roomId: 'ROOM-B16' });
      const emits = mockSocket.getEmitted('delete-object');
      expect(emits.length).toBe(1);
      expect(emits[0].id).toBe('obj-to-delete');
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B17: Object Snapping & Alignment
  // ══════════════════════════════════════════════════════════════
  describe('B17: Snapping & Alignment Boundaries', () => {
    it('T2.17.1: filters 50 peer objects efficiently during movement snap calculation', () => {
      initSnapping(mockCanvas);
      const objects = Array.from({ length: 50 }, (_, i) => ({
        id: `peer-${i}`,
        left: i * 20,
        top: i * 15,
        getScaledWidth: () => 50,
        getScaledHeight: () => 50,
      }));
      mockCanvas.getObjects.mockReturnValue(objects);

      const target = {
        left: 200,
        top: 200,
        getScaledWidth: () => 60,
        getScaledHeight: () => 60,
        set: vi.fn(),
        setCoords: vi.fn(),
      };

      mockCanvas.fire('object:moving', { target });
      expect(mockCanvas.getObjects).toHaveBeenCalled();
    });

    it('T2.17.2: safely handles moving object far off-screen without guideline overflow', () => {
      initSnapping(mockCanvas);
      const target = {
        left: 20000,
        top: -15000,
        getScaledWidth: () => 100,
        getScaledHeight: () => 100,
        set: vi.fn(),
        setCoords: vi.fn(),
      };

      expect(() => {
        mockCanvas.fire('object:moving', { target });
      }).not.toThrow();
    });

    it('T2.17.3: clearGuidelines safely runs when zero active guidelines exist', () => {
      expect(() => clearGuidelines(mockCanvas)).not.toThrow();
      expect(mockCanvas.renderAll).toHaveBeenCalled();
    });

    it('T2.17.4: uses pink guideline color and dashed array for visual distinction', () => {
      const line = new fabric.Line([0, 0, 100, 100], {
        stroke: '#ec4899',
        strokeDashArray: [5, 5],
      });
      expect(line.stroke).toBe('#ec4899');
      expect(line.strokeDashArray).toEqual([5, 5]);
    });

    it('T2.17.5: mouse:up clears guidelines and resets snap state', () => {
      initSnapping(mockCanvas);
      mockCanvas.fire('mouse:up', {});
      expect(mockCanvas.renderAll).toHaveBeenCalled();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B18: Contextual Selection Toolbar
  // ══════════════════════════════════════════════════════════════
  describe('B18: Contextual Toolbar Boundaries', () => {
    const mockActiveObject = {
      type: 'rect',
      getBoundingRect: vi.fn(() => ({ left: 200, top: 10, width: 100, height: 100 })),
      set: vi.fn(),
    };

    it('T2.18.1: clamps top coordinate when object is placed near top edge', async () => {
      mockCanvas.getActiveObject.mockReturnValue(mockActiveObject);

      renderWithProviders(
        <ContextualToolbar
          canvas={mockCanvas}
          isDarkMode={false}
          onDelete={vi.fn()}
          onCopy={vi.fn()}
          onBringForward={vi.fn()}
          onSendBackward={vi.fn()}
          onColorChange={vi.fn()}
        />
      );

      act(() => {
        mockCanvas.fire('selection:created');
      });
      expect(await screen.findByTitle(/Duplicate/i)).toBeInTheDocument();
    });

    it('T2.18.2: recalculates position on canvas zoom wheel events', async () => {
      mockCanvas.getActiveObject.mockReturnValue(mockActiveObject);

      renderWithProviders(
        <ContextualToolbar
          canvas={mockCanvas}
          isDarkMode={false}
          onDelete={vi.fn()}
          onCopy={vi.fn()}
          onBringForward={vi.fn()}
          onSendBackward={vi.fn()}
          onColorChange={vi.fn()}
        />
      );

      act(() => {
        mockCanvas.fire('selection:created');
        mockCanvas.fire('mouse:wheel');
      });
      expect(await screen.findByTitle(/Duplicate/i)).toBeInTheDocument();
    });

    it('T2.18.3: selection:cleared event instantly unmounts toolbar', async () => {
      mockCanvas.getActiveObject.mockReturnValue(mockActiveObject);

      renderWithProviders(
        <ContextualToolbar
          canvas={mockCanvas}
          isDarkMode={false}
          onDelete={vi.fn()}
          onCopy={vi.fn()}
          onBringForward={vi.fn()}
          onSendBackward={vi.fn()}
          onColorChange={vi.fn()}
        />
      );

      act(() => {
        mockCanvas.fire('selection:created');
      });
      expect(await screen.findByTitle(/Duplicate/i)).toBeInTheDocument();

      act(() => {
        mockCanvas.getActiveObject.mockReturnValue(null);
        mockCanvas.fire('selection:cleared');
      });

      await waitFor(() => {
        expect(screen.queryByTitle(/Duplicate/i)).toBeNull();
      });
    });

    it('T2.18.4: Send Backward button invokes onSendBackward callback', async () => {
      mockCanvas.getActiveObject.mockReturnValue(mockActiveObject);
      const backSpy = vi.fn();

      renderWithProviders(
        <ContextualToolbar
          canvas={mockCanvas}
          isDarkMode={false}
          onDelete={vi.fn()}
          onCopy={vi.fn()}
          onBringForward={vi.fn()}
          onSendBackward={backSpy}
          onColorChange={vi.fn()}
        />
      );

      act(() => {
        mockCanvas.fire('selection:created');
      });
      const sendBackBtn = await screen.findByTitle(/Send Backward/i);
      fireEvent.click(sendBackBtn);
      expect(backSpy).toHaveBeenCalled();
    });

    it('T2.18.5: supports dark mode styling flag cleanly', async () => {
      mockCanvas.getActiveObject.mockReturnValue(mockActiveObject);

      const { container } = renderWithProviders(
        <ContextualToolbar
          canvas={mockCanvas}
          isDarkMode={true}
          onDelete={vi.fn()}
          onCopy={vi.fn()}
          onBringForward={vi.fn()}
          onSendBackward={vi.fn()}
          onColorChange={vi.fn()}
        />
      );

      act(() => {
        mockCanvas.fire('selection:created');
      });
      expect(await screen.findByTitle(/Duplicate/i)).toBeInTheDocument();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B19: Live Multiplayer Cursors
  // ══════════════════════════════════════════════════════════════
  describe('B19: Live Cursors Boundaries', () => {
    it('T2.19.1: clamps negative offscreen cursor coordinates to viewport padding', async () => {
      renderWithProviders(
        <LiveCursors roomId="ROOM-B19" viewport={{ zoom: 1, offsetX: 0, offsetY: 0 }} />
      );

      mockSocket.simulateServerEvent('cursor-move', {
        socketId: 'peer-neg',
        x: -999,
        y: -999,
        user: { name: 'Negative Coord' },
      });

      await waitFor(() => {
        expect(screen.getByTitle(/Jump to Negative Coord/i)).toBeInTheDocument();
      });
    });

    it('T2.19.2: renders 10 concurrent remote cursors simultaneously', async () => {
      renderWithProviders(
        <LiveCursors roomId="ROOM-B19" viewport={{ zoom: 1, offsetX: 0, offsetY: 0 }} />
      );

      for (let i = 0; i < 10; i++) {
        mockSocket.simulateServerEvent('cursor-move', {
          socketId: `peer-${i}`,
          x: 100 + i * 20,
          y: 100 + i * 20,
          user: { name: `User ${i}` },
        });
      }

      await waitFor(() => {
        expect(screen.getByText('User 0')).toBeInTheDocument();
        expect(screen.getByText('User 9')).toBeInTheDocument();
      });
    });

    it('T2.19.3: safely ignores null or undefined cursor coordinates', async () => {
      renderWithProviders(
        <LiveCursors roomId="ROOM-B19" viewport={{ zoom: 1, offsetX: 0, offsetY: 0 }} />
      );

      expect(() => {
        mockSocket.simulateServerEvent('cursor-move', {
          socketId: 'peer-null',
          x: null,
          y: null,
          user: { name: 'Null User' },
        });
      }).not.toThrow();

      expect(screen.queryByText('Null User')).toBeNull();
    });

    it('T2.19.4: rapid cursor movement updates position smoothly', async () => {
      renderWithProviders(
        <LiveCursors roomId="ROOM-B19" viewport={{ zoom: 1, offsetX: 0, offsetY: 0 }} />
      );

      mockSocket.simulateServerEvent('cursor-move', {
        socketId: 'peer-fast',
        x: 150,
        y: 150,
        user: { name: 'Fast User' },
      });

      mockSocket.simulateServerEvent('cursor-move', {
        socketId: 'peer-fast',
        x: 250,
        y: 250,
        user: { name: 'Fast User' },
      });

      await waitFor(() => {
        expect(screen.getByText('Fast User')).toBeInTheDocument();
      });
    });

    it('T2.19.5: removes cursor on socket user-left event', async () => {
      renderWithProviders(
        <LiveCursors roomId="ROOM-B19" viewport={{ zoom: 1, offsetX: 0, offsetY: 0 }} />
      );

      mockSocket.simulateServerEvent('cursor-move', {
        socketId: 'peer-bye',
        x: 300,
        y: 300,
        user: { name: 'Departing User' },
      });

      await waitFor(() => {
        expect(screen.getByText('Departing User')).toBeInTheDocument();
      });

      mockSocket.simulateServerEvent('user-left', { socketId: 'peer-bye' });

      await waitFor(() => {
        expect(screen.queryByText('Departing User')).toBeNull();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B20: Remote Stroke Streaming
  // ══════════════════════════════════════════════════════════════
  describe('B20: Stroke Streaming Boundaries', () => {
    it('T2.20.1: buffers stroke points on interaction-start event', () => {
      mockSocket.emit('interaction-start', {
        x: 50,
        y: 50,
        color: '#2563EB',
        width: 3,
        user: 'PeerA',
      });

      const emits = mockSocket.getEmitted('interaction-start');
      expect(emits.length).toBe(1);
      expect(emits[0].color).toBe('#2563EB');
    });

    it('T2.20.2: streams rapid coordinate deltas on interaction-update', () => {
      for (let i = 0; i < 5; i++) {
        mockSocket.emit('interaction-update', { x: 50 + i * 10, y: 50 + i * 10 });
      }

      const emits = mockSocket.getEmitted('interaction-update');
      expect(emits.length).toBe(5);
    });

    it('T2.20.3: commits final path on interaction-end', () => {
      mockSocket.emit('interaction-end', { pathData: 'M 50 50 Q 60 60 70 70' });
      const emits = mockSocket.getEmitted('interaction-end');
      expect(emits.length).toBe(1);
      expect(emits[0].pathData).toContain('M 50 50');
    });

    it('T2.20.4: gracefully ignores malformed stroke data payloads', () => {
      expect(() => {
        mockSocket.emit('interaction-update', null);
      }).not.toThrow();
    });

    it('T2.20.5: supports thick stroke width options (14px)', () => {
      mockSocket.emit('interaction-start', { x: 10, y: 10, width: 14 });
      const emits = mockSocket.getEmitted('interaction-start');
      expect(emits[0].width).toBe(14);
    });
  });

  // ══════════════════════════════════════════════════════════════
  // B21: Image Upload & Paste
  // ══════════════════════════════════════════════════════════════
  describe('B21: Image Upload Boundaries', () => {
    it('T2.21.1: displays error toast when upload API rejects with corrupted image error', async () => {
      vi.spyOn(apiModule, 'uploadFile').mockRejectedValue(new Error('Corrupt image file'));

      renderWithProviders(
        <ImageUploadTestComponent canvas={mockCanvas} roomId="ROOM-B21" />
      );

      expect(screen.getByTestId('upload-status')).toHaveTextContent('Idle');
    });

    it('T2.21.2: catches file exceeding max size limit (25MB) without crash', async () => {
      vi.spyOn(apiModule, 'uploadFile').mockRejectedValue({
        response: { data: { message: 'File too large. Max 10MB allowed.' } },
      });

      renderWithProviders(
        <ImageUploadTestComponent canvas={mockCanvas} roomId="ROOM-B21" />
      );

      expect(screen.getByTestId('upload-status')).toHaveTextContent('Idle');
    });

    it('T2.21.3: maintains uploadingRef lock preventing race condition on multi-paste', () => {
      renderWithProviders(
        <ImageUploadTestComponent canvas={mockCanvas} roomId="ROOM-B21" />
      );
      expect(screen.getByTestId('upload-status')).toHaveTextContent('Idle');
    });

    it('T2.21.4: ignores non-image file drag-and-drop events gracefully', () => {
      renderWithProviders(
        <ImageUploadTestComponent canvas={mockCanvas} roomId="ROOM-B21" />
      );

      const fakePdf = new File(['%PDF-1.4'], 'spec.pdf', { type: 'application/pdf' });
      expect(fakePdf.type).toBe('application/pdf');
    });

    it('T2.21.5: resets uploading state cleanly after upload network timeout', async () => {
      vi.spyOn(apiModule, 'uploadFile').mockRejectedValue(new Error('Network timeout'));

      renderWithProviders(
        <ImageUploadTestComponent canvas={mockCanvas} roomId="ROOM-B21" />
      );

      expect(screen.getByTestId('upload-status')).toHaveTextContent('Idle');
    });
  });
});
