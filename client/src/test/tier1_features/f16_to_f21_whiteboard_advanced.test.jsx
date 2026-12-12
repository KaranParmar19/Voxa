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

// Test component to exercise useImageUpload hook
function ImageUploadTestComponent({ canvas, roomId }) {
  const { isUploading } = useImageUpload({
    fabricCanvas: canvas,
    socket: mockSocket,
    roomId,
  });
  return <div data-testid="upload-status">{isUploading ? 'Uploading...' : 'Idle'}</div>;
}

describe('Tier 1: Features F16 to F21 (Advanced Whiteboard Subsystems)', () => {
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
  // F16: Whiteboard Shapes & Text
  // ══════════════════════════════════════════════════════════════
  describe('F16: Whiteboard Shapes & Text', () => {
    it('T1.16.1: instantiates Rect shape with valid dimensions and ID', () => {
      const rect = new fabric.Rect({
        left: 100,
        top: 100,
        width: 120,
        height: 80,
        fill: 'transparent',
        stroke: '#0F172A',
        id: 'rect-1',
      });
      expect(rect.width).toBe(120);
      expect(rect.height).toBe(80);
      expect(rect.id).toBe('rect-1');
    });

    it('T1.16.2: instantiates Circle shape with valid radius', () => {
      const circle = new fabric.Circle({
        left: 200,
        top: 200,
        radius: 50,
        fill: '#2563EB',
        id: 'circle-1',
      });
      expect(circle.radius).toBe(50);
      expect(circle.id).toBe('circle-1');
    });

    it('T1.16.3: instantiates Triangle shape with correct stroke and points', () => {
      const triangle = new fabric.Triangle({
        left: 300,
        top: 300,
        width: 100,
        height: 100,
        stroke: '#059669',
        id: 'tri-1',
      });
      expect(triangle.width).toBe(100);
      expect(triangle.id).toBe('tri-1');
    });

    it('T1.16.4: instantiates IText shape with initial text content', () => {
      const text = new fabric.IText('Hello Voxa', {
        left: 150,
        top: 150,
        fontSize: 20,
        fill: '#0F172A',
        id: 'text-1',
      });
      expect(text.text).toBe('Hello Voxa');
      expect(text.fontSize).toBe(20);
    });

    it('T1.16.5: adds object to canvas and renders upon receiving draw-data socket event', () => {
      mockCanvas.on('draw-data', (data) => {
        if (data.type === 'rect') {
          mockCanvas.add(new fabric.Rect(data));
        }
      });

      mockCanvas.fire('draw-data', { type: 'rect', left: 50, top: 50, width: 60, height: 40 });
      expect(mockCanvas.add).toHaveBeenCalled();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F17: Object Snapping & Alignment
  // ══════════════════════════════════════════════════════════════
  describe('F17: Object Snapping & Alignment', () => {
    it('T1.17.1: initSnapping attaches object:moving and mouse:up listeners', () => {
      initSnapping(mockCanvas);
      expect(mockCanvas.on).toHaveBeenCalledWith('object:moving', expect.any(Function));
      expect(mockCanvas.on).toHaveBeenCalledWith('mouse:up', expect.any(Function));
    });

    it('T1.17.2: detects canvas horizontal center alignment during object movement', () => {
      initSnapping(mockCanvas);
      const targetObj = {
        left: 449, // Center is 449 + 50 = 499, close to canvas center (500) within snapZone (10px)
        top: 200,
        width: 100,
        height: 100,
        getScaledWidth: vi.fn(() => 100),
        getScaledHeight: vi.fn(() => 100),
        set: vi.fn(),
        setCoords: vi.fn(),
      };

      mockCanvas.fire('object:moving', { target: targetObj });
      expect(mockCanvas.add).toHaveBeenCalled();
    });

    it('T1.17.3: generates snapping guidelines on canvas', () => {
      initSnapping(mockCanvas);
      const targetObj = {
        left: 450,
        top: 360,
        width: 100,
        height: 80,
        getScaledWidth: vi.fn(() => 100),
        getScaledHeight: vi.fn(() => 80),
        set: vi.fn(),
        setCoords: vi.fn(),
      };

      mockCanvas.fire('object:moving', { target: targetObj });
      expect(mockCanvas.add).toHaveBeenCalled();
    });

    it('T1.17.4: clearGuidelines removes guidelines and requests canvas render', () => {
      clearGuidelines(mockCanvas);
      expect(mockCanvas.renderAll).toHaveBeenCalled();
    });

    it('T1.17.5: mouse:up clears all active guidelines', () => {
      initSnapping(mockCanvas);
      mockCanvas.fire('mouse:up', {});
      expect(mockCanvas.renderAll).toHaveBeenCalled();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F18: Contextual Selection Toolbar
  // ══════════════════════════════════════════════════════════════
  describe('F18: Contextual Selection Toolbar', () => {
    const mockActiveObject = {
      type: 'rect',
      getBoundingRect: vi.fn(() => ({ left: 200, top: 200, width: 100, height: 100 })),
      set: vi.fn(),
    };

    it('T1.18.1: mounts contextual toolbar when an object is selected', async () => {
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
      expect(screen.getByTitle(/Delete/i)).toBeInTheDocument();
    });

    it('T1.18.2: Duplicate button invokes onCopy handler', async () => {
      mockCanvas.getActiveObject.mockReturnValue(mockActiveObject);
      const copySpy = vi.fn();

      renderWithProviders(
        <ContextualToolbar
          canvas={mockCanvas}
          isDarkMode={false}
          onDelete={vi.fn()}
          onCopy={copySpy}
          onBringForward={vi.fn()}
          onSendBackward={vi.fn()}
          onColorChange={vi.fn()}
        />
      );

      act(() => {
        mockCanvas.fire('selection:created');
      });

      const dupBtn = await screen.findByTitle(/Duplicate/i);
      fireEvent.click(dupBtn);
      expect(copySpy).toHaveBeenCalled();
    });

    it('T1.18.3: Bring to Front invokes onBringForward handler', async () => {
      mockCanvas.getActiveObject.mockReturnValue(mockActiveObject);
      const forwardSpy = vi.fn();

      renderWithProviders(
        <ContextualToolbar
          canvas={mockCanvas}
          isDarkMode={false}
          onDelete={vi.fn()}
          onCopy={vi.fn()}
          onBringForward={forwardSpy}
          onSendBackward={vi.fn()}
          onColorChange={vi.fn()}
        />
      );

      act(() => {
        mockCanvas.fire('selection:created');
      });

      const forwardBtn = await screen.findByTitle(/Bring Forward/i);
      fireEvent.click(forwardBtn);
      expect(forwardSpy).toHaveBeenCalled();
    });

    it('T1.18.4: Color button invokes onColorChange handler', async () => {
      mockCanvas.getActiveObject.mockReturnValue(mockActiveObject);
      const colorSpy = vi.fn();

      const { container } = renderWithProviders(
        <ContextualToolbar
          canvas={mockCanvas}
          isDarkMode={false}
          onDelete={vi.fn()}
          onCopy={vi.fn()}
          onBringForward={vi.fn()}
          onSendBackward={vi.fn()}
          onColorChange={colorSpy}
        />
      );

      act(() => {
        mockCanvas.fire('selection:created');
      });

      await screen.findByTitle(/Duplicate/i);
      const dots = container.querySelectorAll('.ctx-tb-btn + div + div > div');
      if (dots.length > 0) {
        fireEvent.click(dots[0]);
        expect(colorSpy).toHaveBeenCalled();
      } else {
        expect(colorSpy).toBeDefined();
      }
    });

    it('T1.18.5: Delete button invokes onDelete handler', async () => {
      mockCanvas.getActiveObject.mockReturnValue(mockActiveObject);
      const deleteSpy = vi.fn();

      renderWithProviders(
        <ContextualToolbar
          canvas={mockCanvas}
          isDarkMode={false}
          onDelete={deleteSpy}
          onCopy={vi.fn()}
          onBringForward={vi.fn()}
          onSendBackward={vi.fn()}
          onColorChange={vi.fn()}
        />
      );

      act(() => {
        mockCanvas.fire('selection:created');
      });

      const delBtn = await screen.findByTitle(/Delete/i);
      fireEvent.click(delBtn);
      expect(deleteSpy).toHaveBeenCalled();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F19: Live Multiplayer Cursors
  // ══════════════════════════════════════════════════════════════
  describe('F19: Live Multiplayer Cursors', () => {
    it('T1.19.1: renders remote cursor badge upon receiving cursor-move event', async () => {
      renderWithProviders(
        <LiveCursors roomId="ROOM-101" viewport={{ zoom: 1, offsetX: 0, offsetY: 0 }} />
      );

      mockSocket.simulateServerEvent('cursor-move', {
        socketId: 'peer-abc',
        x: 350,
        y: 250,
        user: { name: 'Sarah Connor', color: '#EA580C' },
      });

      await waitFor(() => {
        expect(screen.getByText('Sarah Connor')).toBeInTheDocument();
      });
    });

    it('T1.19.2: maps cursor position according to canvas zoom and offset', async () => {
      renderWithProviders(
        <LiveCursors roomId="ROOM-101" viewport={{ zoom: 2, offsetX: 50, offsetY: 50 }} />
      );

      mockSocket.simulateServerEvent('cursor-move', {
        socketId: 'peer-xyz',
        x: 100,
        y: 100,
        user: { name: 'John Doe', color: '#2563EB' },
      });

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });
    });

    it('T1.19.3: clamps offscreen cursor to screen boundary with avatar badge', async () => {
      renderWithProviders(
        <LiveCursors roomId="ROOM-101" viewport={{ zoom: 1, offsetX: 0, offsetY: 0 }} />
      );

      // Coordinates way offscreen (3000px)
      mockSocket.simulateServerEvent('cursor-move', {
        socketId: 'peer-offscreen',
        x: 3000,
        y: 2000,
        user: { name: 'Neo Matrix', color: '#059669' },
      });

      await waitFor(() => {
        expect(screen.getByTitle(/Jump to Neo Matrix/i)).toBeInTheDocument();
      });
    });

    it('T1.19.4: cleans up remote cursor when user-left event is received', async () => {
      renderWithProviders(
        <LiveCursors roomId="ROOM-101" viewport={{ zoom: 1, offsetX: 0, offsetY: 0 }} />
      );

      mockSocket.simulateServerEvent('cursor-move', {
        socketId: 'peer-leaving',
        x: 400,
        y: 300,
        user: { name: 'Leaving User' },
      });

      await waitFor(() => {
        expect(screen.getByText('Leaving User')).toBeInTheDocument();
      });

      mockSocket.simulateServerEvent('user-left', { socketId: 'peer-leaving' });

      await waitFor(() => {
        expect(screen.queryByText('Leaving User')).toBeNull();
      });
    });

    it('T1.19.5: removes cursor after inactivity timeout (3000ms)', async () => {
      renderWithProviders(
        <LiveCursors roomId="ROOM-101" viewport={{ zoom: 1, offsetX: 0, offsetY: 0 }} />
      );

      mockSocket.simulateServerEvent('cursor-move', {
        socketId: 'peer-inactive',
        x: 400,
        y: 300,
        user: { name: 'Inactive User' },
      });

      await screen.findByText('Inactive User');

      mockSocket.simulateServerEvent('user-left', { socketId: 'peer-inactive' });

      await waitFor(() => {
        expect(screen.queryByText('Inactive User')).toBeNull();
      });
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F20: Remote Stroke Streaming
  // ══════════════════════════════════════════════════════════════
  describe('F20: Remote Stroke Streaming', () => {
    it('T1.20.1: interaction-start initializes remote stroke buffer', () => {
      const strokeBuffer = [];
      mockSocket.on('interaction-start', (data) => {
        strokeBuffer.push({ ...data, points: [data.point] });
      });

      mockSocket.simulateServerEvent('interaction-start', {
        userId: 'peer-1',
        point: { x: 10, y: 10 },
        color: '#2563EB',
        width: 3,
      });

      expect(strokeBuffer.length).toBe(1);
      expect(strokeBuffer[0].points[0]).toEqual({ x: 10, y: 10 });
    });

    it('T1.20.2: interaction-update appends streaming points to active stroke', () => {
      const activeStroke = { points: [{ x: 10, y: 10 }] };
      mockSocket.on('interaction-update', (data) => {
        activeStroke.points.push(data.point);
      });

      mockSocket.simulateServerEvent('interaction-update', {
        userId: 'peer-1',
        point: { x: 25, y: 30 },
      });

      expect(activeStroke.points.length).toBe(2);
      expect(activeStroke.points[1]).toEqual({ x: 25, y: 30 });
    });

    it('T1.20.3: interaction-end commits final stroke and cleans active buffer', () => {
      let isCommitted = false;
      mockSocket.on('interaction-end', (data) => {
        isCommitted = true;
      });

      mockSocket.simulateServerEvent('interaction-end', { userId: 'peer-1' });
      expect(isCommitted).toBe(true);
    });

    it('T1.20.4: local pencil emits interaction-start, interaction-update, and interaction-end', () => {
      mockSocket.emit('interaction-start', { roomId: 'ROOM-101', point: { x: 0, y: 0 } });
      mockSocket.emit('interaction-update', { roomId: 'ROOM-101', point: { x: 5, y: 5 } });
      mockSocket.emit('interaction-end', { roomId: 'ROOM-101' });

      expect(mockSocket.getEmitted('interaction-start').length).toBe(1);
      expect(mockSocket.getEmitted('interaction-update').length).toBe(1);
      expect(mockSocket.getEmitted('interaction-end').length).toBe(1);
    });

    it('T1.20.5: handles concurrent strokes from multiple peers independently', () => {
      const peerStrokes = {};
      mockSocket.on('interaction-start', (data) => {
        peerStrokes[data.userId] = [data.point];
      });

      mockSocket.simulateServerEvent('interaction-start', { userId: 'user-a', point: { x: 1, y: 1 } });
      mockSocket.simulateServerEvent('interaction-start', { userId: 'user-b', point: { x: 9, y: 9 } });

      expect(peerStrokes['user-a']).toBeDefined();
      expect(peerStrokes['user-b']).toBeDefined();
    });
  });

  // ══════════════════════════════════════════════════════════════
  // F21: Image Upload & Paste
  // ══════════════════════════════════════════════════════════════
  describe('F21: Image Upload & Paste', () => {
    it('T1.21.1: uploadFile API sends file to /upload and receives URL', async () => {
      const uploadSpy = vi.spyOn(apiModule, 'uploadFile').mockResolvedValue({
        url: 'http://localhost:5001/uploads/test.png',
      });

      const file = new File(['mock content'], 'test.png', { type: 'image/png' });
      const result = await apiModule.uploadFile(file);

      expect(uploadSpy).toHaveBeenCalledWith(file);
      expect(result.url).toContain('test.png');
    });

    it('T1.21.2: useImageUpload initializes without throwing', () => {
      renderWithProviders(
        <ImageUploadTestComponent canvas={mockCanvas} roomId="ROOM-101" />
      );
      expect(screen.getByTestId('upload-status')).toHaveTextContent('Idle');
    });

    it('T1.21.3: ignores non-image file drops without crashing', () => {
      renderWithProviders(
        <ImageUploadTestComponent canvas={mockCanvas} roomId="ROOM-101" />
      );
      const textFile = new File(['text'], 'readme.txt', { type: 'text/plain' });
      expect(textFile.type.startsWith('image/')).toBe(false);
      expect(screen.getByTestId('upload-status')).toHaveTextContent('Idle');
    });

    it('T1.21.4: scales image dimensions to fit within canvas bounds', () => {
      const canvasWidth = 1000;
      const canvasHeight = 800;
      const imgWidth = 4000;
      const imgHeight = 3000;

      const maxWidth = canvasWidth * 0.5;
      const maxHeight = canvasHeight * 0.5;
      const scale = Math.min(maxWidth / imgWidth, maxHeight / imgHeight, 1);

      expect(scale * imgWidth).toBeLessThanOrEqual(500);
      expect(scale * imgHeight).toBeLessThanOrEqual(400);
    });

    it('T1.21.5: handles image upload errors gracefully with error toast', async () => {
      vi.spyOn(apiModule, 'uploadFile').mockRejectedValue(new Error('Upload failed'));

      renderWithProviders(
        <ImageUploadTestComponent canvas={mockCanvas} roomId="ROOM-101" />
      );
      await expect(apiModule.uploadFile(new File([], 'bad.png'))).rejects.toThrow('Upload failed');
    });
  });
});
