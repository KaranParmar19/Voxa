import { vi } from 'vitest';

export const setupWandboxMock = (scenario = 'success', customData = {}) => {
  const originalFetch = global.fetch;

  global.fetch = vi.fn(async (url, options) => {
    if (typeof url === 'string' && url.includes('wandbox.org/api/compile.json')) {
      const body = options?.body ? JSON.parse(options.body) : {};

      switch (scenario) {
        case 'stderr_warn':
        case 'signal_kill':
        case 'huge_out':
        case 'success':
          return {
            ok: true,
            status: 200,
            json: async () => ({
              status: '0',
              program_output: customData.program_output || 'Hello, VOXA!\n',
              ...customData,
            }),
          };

        case 'compile_error':
          return {
            ok: true,
            status: 200,
            json: async () => ({
              status: '1',
              compiler_error:
                customData.compiler_error ||
                'main.cpp:3:1: error: expected ‘;’ before ‘return’',
              ...customData,
            }),
          };

        case 'runtime_error':
          return {
            ok: true,
            status: 200,
            json: async () => ({
              status: '139',
              program_error: customData.program_error || 'Segmentation fault',
              signal: 'SIGSEGV',
              ...customData,
            }),
          };

        case 'network_error':
          throw new Error('Network request failed');

        default:
          return {
            ok: false,
            status: 500,
            json: async () => ({ error: 'Internal Server Error' }),
          };
      }
    }
    return originalFetch(url, options);
  });

  return () => {
    global.fetch = originalFetch;
  };
};

export default setupWandboxMock;
