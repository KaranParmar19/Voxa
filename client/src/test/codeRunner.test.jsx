import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from './utils/renderWithProviders';
import { mockSocket } from './mocks/mockSocket';
import { simulateYjsInitialSync } from './utils/yjsSimulation';
import CodeEditor from '../components/CodeEditor';
import {
  executeCode,
  formatWandboxOutput,
  pickLiveCompiler,
  resetCompilerCache,
} from '../services/codeRunner';

const user = { _id: 'dev1', name: 'Dev' };
const roomId = 'CODE01';

afterEach(() => {
  resetCompilerCache();
  vi.restoreAllMocks();
});

describe('codeRunner service', () => {
  it('selects versioned Python 3 compilers and skips broken cpython-head', () => {
    const list = [
      { language: 'Python', name: 'cpython-head' },
      { language: 'Python', name: 'cpython-2.7-head' },
      { language: 'Python', name: 'cpython-3.15.2' },
      { language: 'Python', name: 'cpython-3.14.10' },
    ];
    expect(pickLiveCompiler(list, { wandboxLanguage: 'Python', preferredPattern: /^cpython-3\.\d+/ })).toBe('cpython-3.15.2');
  });

  it('self-heals when Wandbox returns Unknown compiler by querying list.json and retrying', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: async () => 'Error: Unknown compiler',
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          { language: 'Go', name: 'go-1.28.0' },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          status: '0',
          program_output: 'Hello Go\n',
        }),
      });

    const out = await executeCode({
      languageId: 'go',
      code: 'package main\nimport "fmt"\nfunc main(){fmt.Println("Hello Go")}',
    });

    expect(out).toBe('Hello Go\n');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const retryBody = JSON.parse(fetchMock.mock.calls[2][1].body);
    expect(retryBody.compiler).toBe('go-1.28.0');
  });

  it('formats silent status-0 runs cleanly without throwing unexpected response', () => {
    expect(formatWandboxOutput({ status: '0' })).toBe('(No output)');
    expect(formatWandboxOutput({ status: '1', compiler_message: 'syntax error' })).toContain('Compilation Error');
  });
});

describe('CodeEditor execution UX', () => {
  it('runs Python with live compiler and displays stdout in the console', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ status: '0', program_output: 'Hello, VOXA!\n' }),
    });

    renderWithProviders(<CodeEditor user={user} roomId={roomId} />);
    act(() => simulateYjsInitialSync(mockSocket, ''));

    fireEvent.change(screen.getByLabelText('Programming language'), { target: { value: 'python' } });
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));

    await waitFor(() => expect(screen.getByText(/Hello, VOXA!/)).toBeInTheDocument());
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.compiler).toBe('cpython-3.14.10');
    expect(sent.code).toContain('print("Hello, VOXA!")');
  });

  it('warns instead of calling compiler when buffer is empty', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    renderWithProviders(<CodeEditor user={user} roomId={roomId} />);
    act(() => simulateYjsInitialSync(mockSocket, '   '));

    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    expect(await screen.findByText(/Editor is empty/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
