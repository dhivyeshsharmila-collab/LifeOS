import { existsSync } from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { z } from 'zod';

export interface User { id: string; role?: string }
export interface Admin {
  list(): Promise<{ id: string; email?: string; created: string; lastSignIn?: string; banned: boolean }[]>;
  setBanned(id: string, banned: boolean): Promise<void>;
}
export interface Options {
  origin: string;
  /** Returns the signed-in user for a bearer token, or null. Omit in local mode. */
  verify?: (token: string) => Promise<User | null>;
  /** Omit when no AI key is configured. */
  generate?: (message: string, json?: boolean) => Promise<string>;
  /** Omit when no service role key is configured. */
  admin?: Admin;
  /** Folder with the built web app, served in production. */
  webDir?: string;
}

const Chat = z.object({ message: z.string().trim().min(1).max(2000) });
const Breakdown = z.object({ task: z.string().trim().min(1).max(300) });
const Steps = z.object({ steps: z.array(z.object({ title: z.string().min(1).max(200), minutes: z.number().int().min(5).max(600) })).min(1).max(12) });
const Ban = z.object({ banned: z.boolean() });

const log = (msg: string, detail: unknown) => console.error(JSON.stringify({ level: 'error', msg, detail: detail instanceof Error ? detail.message : String(detail) }));

export function createApp({ origin, verify, generate, admin, webDir }: Options) {
  const app = express();
  app.use(helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }, // Google sign-in popup
    contentSecurityPolicy: { directives: {
      scriptSrc: ["'self'", "'wasm-unsafe-eval'", 'https://accounts.google.com'],
      connectSrc: ["'self'", 'blob:', 'data:', 'https://*.supabase.co', 'https://www.googleapis.com', 'https://gmail.googleapis.com', 'https://accounts.google.com'],
      workerSrc: ["'self'", 'blob:'],
      frameSrc: ['https://accounts.google.com'],
      imgSrc: ["'self'", 'data:', 'blob:'],
    } },
  }));
  app.use(cors({ origin }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_req, res) => { res.json({ ok: true, ai: Boolean(generate), auth: Boolean(verify) }); });
  app.get('/api/openapi.json', (_req, res) => {
    const post = (name: string) => ({ post: { summary: name, responses: { 200: { description: 'OK' }, 400: { description: 'Invalid input' }, 401: { description: 'Not signed in' }, 429: { description: 'Rate limit' } } } });
    res.json({ openapi: '3.1.0', info: { title: 'LifeOS API', version: '0.2.0' }, paths: {
      '/api/health': { get: { responses: { 200: { description: 'Service status' } } } },
      '/api/ai/chat': post('Chat with Gemini'), '/api/ai/breakdown': post('Split a task into steps'),
      '/api/admin/users': { get: { responses: { 200: { description: 'Users' }, 403: { description: 'Admins only' } } } },
      '/api/admin/users/{id}/ban': post('Block or unblock a user'),
    } });
  });

  const requireUser: RequestHandler = async (req, res, next) => {
    if (!verify) return next();
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const user = token ? await verify(token).catch(() => null) : null;
    if (!user) { res.status(401).json({ error: 'Please sign in.' }); return; }
    res.locals.user = user;
    next();
  };
  const requireAdmin: RequestHandler = (_req, res, next) => {
    if (!verify || !admin) { res.status(503).json({ error: 'Admin needs Supabase and SUPABASE_SERVICE_ROLE_KEY in server/.env.' }); return; }
    if ((res.locals.user as User | undefined)?.role !== 'admin') { res.status(403).json({ error: 'Admins only.' }); return; }
    next();
  };
  // Fair-use limit to control AI cost.
  const limiter = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests. Try again in a minute.' } });

  app.post('/api/ai/chat', limiter, requireUser, async (req, res) => {
    const parsed = Chat.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Message must be 1 to 2000 characters.' }); return; }
    if (!generate) { res.status(503).json({ error: 'AI is not configured. Add GEMINI_API_KEY to server/.env.' }); return; }
    try {
      res.json({ text: await generate(parsed.data.message) });
    } catch (err) {
      log('ai_failed', err);
      res.status(502).json({ error: 'The AI service failed. Please try again.' });
    }
  });

  app.post('/api/ai/breakdown', limiter, requireUser, async (req, res) => {
    const parsed = Breakdown.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Task must be 1 to 300 characters.' }); return; }
    if (!generate) { res.status(503).json({ error: 'AI is not configured. Add GEMINI_API_KEY to server/.env.' }); return; }
    try {
      const raw = await generate(`Split this task into 3 to 7 small steps. Reply as JSON {"steps":[{"title":string,"minutes":integer}]}.\nTask: ${parsed.data.task}`, true);
      // Model output is untrusted: only a validated shape is returned.
      res.json(Steps.parse(JSON.parse(raw)));
    } catch (err) {
      log('ai_failed', err);
      res.status(502).json({ error: 'The AI reply could not be used. Please try again.' });
    }
  });

  app.get('/api/admin/users', requireUser, requireAdmin, async (_req, res) => {
    try { res.json({ users: await admin!.list() }); }
    catch (err) { log('admin_failed', err); res.status(502).json({ error: 'Could not load users.' }); }
  });
  app.post('/api/admin/users/:id/ban', requireUser, requireAdmin, async (req, res) => {
    const id = z.uuid().safeParse(req.params.id), body = Ban.safeParse(req.body);
    if (!id.success || !body.success) { res.status(400).json({ error: 'Invalid request.' }); return; }
    if (id.data === (res.locals.user as User).id) { res.status(400).json({ error: 'You cannot block yourself.' }); return; }
    try { await admin!.setBanned(id.data, body.data.banned); res.json({ ok: true }); }
    catch (err) { log('admin_failed', err); res.status(502).json({ error: 'Could not update the user.' }); }
  });

  if (webDir && existsSync(path.join(webDir, 'index.html'))) {
    app.use(express.static(webDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(webDir, 'index.html'));
    });
  }
  return app;
}
