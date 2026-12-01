import { expect, it } from 'vitest';
import { baseUrl, EMULATOR_BASE_URL, PRODUCTION_BASE_URL } from './config.js';

it('usa produção HTTPS e só aceita override HTTPS fora do emulador', () => {
  expect(baseUrl({})).toBe(PRODUCTION_BASE_URL);
  expect(baseUrl({ MCP_BASE_URL: 'https://mcp-x.a.run.app/' })).toBe('https://mcp-x.a.run.app');
  expect(() => baseUrl({ MCP_BASE_URL: 'http://127.0.0.1:2305' })).toThrow();
});

it('no emulador usa a URL direta da função ou um loopback explícito', () => {
  const emulator = { FUNCTIONS_EMULATOR: 'true' };
  expect(baseUrl(emulator)).toBe(EMULATOR_BASE_URL);
  expect(baseUrl({ ...emulator, MCP_BASE_URL: 'http://localhost:2306' })).toBe('http://localhost:2306');
  for (const bad of ['http://evil.example', 'https://nossamudanca.web.app', 'http://u@localhost:1', 'http://localhost:1/?a'])
    expect(() => baseUrl({ ...emulator, MCP_BASE_URL: bad })).toThrow();
});
