import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp, type Options } from './app.js';

const servers: Server[] = [];
async function start(opts: Partial<Options>) {
  const server = createApp({ origin: 'http://localhost:5173', ...opts }).listen(0, '127.0.0.1');
  servers.push(server);
  await new Promise((r) => server.once('listening', r));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
const post = (url: string, body: unknown, token?: string) => fetch(`${url}/api/ai/chat`, {
  method: 'POST', body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
});
afterAll(() => { servers.forEach((s) => s.close()); });

describe('API', () => {
  it('reports health', async () => {
    const url = await start({});
    expect(await (await fetch(`${url}/api/health`)).json()).toEqual({ ok: true, ai: false, auth: false });
  });
  it('rejects users who are not signed in', async () => {
    const url = await start({ verify: async (t) => (t === 'good' ? { id: 'u' } : null), generate: async () => 'hi' });
    expect((await post(url, { message: 'x' })).status).toBe(401);
    expect((await post(url, { message: 'x' }, 'bad')).status).toBe(401);
    expect(await (await post(url, { message: 'x' }, 'good')).json()).toEqual({ text: 'hi' });
  });
  it('validates input and handles a missing AI key', async () => {
    const url = await start({});
    expect((await post(url, { message: '' })).status).toBe(400);
    expect((await post(url, { message: 'hello' })).status).toBe(503);
  });
  it('rate limits', async () => {
    const url = await start({ generate: async () => 'ok' });
    let last = 0;
    for (let i = 0; i < 11; i++) last = (await post(url, { message: 'x' })).status;
    expect(last).toBe(429);
  });
  it('allows only admins to manage users', async () => {
  const banned: string[] = [];
  const url = await start({
    verify: async (t) => ({ id: '00000000-0000-4000-8000-000000000001', role: t === 'boss' ? 'admin' : undefined }),
    admin: { list: async () => [], setBanned: async (id) => { banned.push(id); } },
  });
  const get = (token?: string) => fetch(`${url}/api/admin/users`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  expect((await get()).status).toBe(401);
  expect((await get('someone')).status).toBe(403);
  expect((await get('boss')).status).toBe(200);
  const ban = (id: string, token: string) => fetch(`${url}/api/admin/users/${id}/ban`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: '{"banned":true}' });
  expect((await ban('00000000-0000-4000-8000-000000000002', 'someone')).status).toBe(403);
  expect((await ban('00000000-0000-4000-8000-000000000001', 'boss')).status).toBe(400);
  expect((await ban('00000000-0000-4000-8000-000000000002', 'boss')).status).toBe(200);
  expect(banned).toHaveLength(1);
  });
  it('returns only validated AI steps', async () => {
    let reply = '{"steps":[{"title":"Draft","minutes":30}]}';
    const url = await start({ generate: async () => reply });
    const ask = () => fetch(`${url}/api/ai/breakdown`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"task":"Report"}' });
    expect((await ask()).status).toBe(200);
    reply = '{"steps":[{"title":"x","minutes":-1}]}';
    expect((await ask()).status).toBe(502);
  });
});
