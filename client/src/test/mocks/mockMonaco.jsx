import React, { useEffect, useRef } from 'react';
import { vi } from 'vitest';

export class MockMonacoModel {
  constructor(initialValue = '') {
    this.value = initialValue;
    this.changeListeners = new Set();
  }

  getValue() {
    return this.value;
  }

  setValue(newValue) {
    this.value = newValue;
    this.changeListeners.forEach((cb) =>
      cb({
        changes: [{ range: this.getFullModelRange(), text: newValue }],
      })
    );
  }

  getFullModelRange() {
    const lines = this.value.split('\n');
    return {
      startLineNumber: 1,
      startColumn: 1,
      endLineNumber: lines.length || 1,
      endColumn: (lines[lines.length - 1] || '').length + 1,
    };
  }

  pushEditOperations(beforeCursorState, editOperations) {
    for (const op of editOperations) {
      if (op.text !== undefined) {
        this.setValue(op.text);
      }
    }
    return [];
  }

  onDidChangeContent(callback) {
    this.changeListeners.add(callback);
    return {
      dispose: () => this.changeListeners.delete(callback),
    };
  }
}

export class MockEditorInstance {
  constructor(initialValue = '') {
    this.model = new MockMonacoModel(initialValue);
    this.cursorListeners = new Set();
    this.selectionListeners = new Set();
  }

  getModel() {
    return this.model;
  }

  getValue() {
    return this.model.getValue();
  }

  setValue(val) {
    this.model.setValue(val);
  }

  getSelection() {
    return {
      startLineNumber: 1,
      startColumn: 1,
      endLineNumber: 1,
      endColumn: 1,
    };
  }

  deltaDecorations(oldDecorations, newDecorations) {
    return newDecorations ? newDecorations.map((_, i) => 'mock-dec-' + i) : [];
  }

  onDidChangeCursorPosition(cb) {
    this.cursorListeners.add(cb);
    return { dispose: () => this.cursorListeners.delete(cb) };
  }

  onDidChangeCursorSelection(cb) {
    this.selectionListeners.add(cb);
    return { dispose: () => this.selectionListeners.delete(cb) };
  }

  focus = vi.fn();
  layout = vi.fn();
  dispose = vi.fn();
}

export const mockMonacoNamespace = {
  editor: {
    create: vi.fn(),
  },
  Range: class {
    constructor(sl, sc, el, ec) {
      this.startLineNumber = sl;
      this.startColumn = sc;
      this.endLineNumber = el;
      this.endColumn = ec;
    }
  },
  Position: class {
    constructor(l, c) {
      this.lineNumber = l;
      this.column = c;
    }
  },
};

/** High-fidelity Monaco Editor drop-in mock component */
export const MockMonacoEditor = ({
  language,
  theme,
  value,
  defaultValue,
  onMount,
  onChange,
}) => {
  const [val, setVal] = React.useState(value || defaultValue || '');
  const [editorInstance] = React.useState(() => new MockEditorInstance(value || defaultValue || ''));
  const editorRef = useRef(editorInstance);

  useEffect(() => {
    const sub = editorInstance.getModel().onDidChangeContent(() => {
      setVal(editorInstance.getValue());
    });
    if (onMount) {
      onMount(editorInstance, mockMonacoNamespace);
    }
    return () => sub.dispose();
  }, [editorInstance, onMount]);

  return (
    <div
      data-testid="monaco-editor-container"
      data-language={language}
      data-theme={theme}
      style={{ width: '100%', height: '100%', position: 'relative' }}
    >
      <textarea
        data-testid="monaco-textarea"
        aria-label="Code Editor"
        value={val}
        onChange={(e) => {
          editorRef.current.setValue(e.target.value);
          setVal(e.target.value);
          if (onChange) onChange(e.target.value);
        }}
        style={{ width: '100%', height: '100%', fontFamily: 'monospace' }}
      />
    </div>
  );
};

export default MockMonacoEditor;
