import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js';
import 'monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution.js';
import 'monaco-editor/esm/vs/editor/contrib/find/browser/findController.js';
import 'monaco-editor/esm/vs/editor/contrib/bracketMatching/browser/bracketMatching.js';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker.js?worker';

// Use the exact editor instance imported by y-monaco, including in offline builds.
self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
loader.config({ monaco });
