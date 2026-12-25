import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';
import { createApp, type Admin } from './app.js';

const { GEMINI_API_KEY, GEMINI_MODEL, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, CLIENT_ORIGIN, PORT, HOST } = process.env;

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, noSession) : null;
// The service role key stays on the server and is used only for account management.
const service = SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, noSession) : null;
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;
// Without Supabase there is no sign-in, so only listen on this computer.
const host = supabase ? (HOST ?? '0.0.0.0') : '127.0.0.1';

const admin: Admin | undefined = service ? {
  async list() {
    const { data, error } = await service.auth.admin.listUsers({ perPage: 200 });
    if (error) throw error;
    return data.users.map((u) => ({ id: u.id, email: u.email, created: u.created_at, lastSignIn: u.last_sign_in_at, banned: Boolean(u.banned_until && new Date(u.banned_until) > new Date()) }));
  },
  async setBanned(id, banned) {
    const { error } = await service.auth.admin.updateUserById(id, { ban_duration: banned ? '87600h' : 'none' });
    if (error) throw error;
  },
} : undefined;

const app = createApp({
  origin: CLIENT_ORIGIN ?? 'http://localhost:5173',
  admin,
  webDir: fileURLToPath(new URL('../../client/dist', import.meta.url)),
  verify: supabase ? async (token) => {
    const { user } = (await supabase.auth.getUser(token)).data;
    // app_metadata can only be changed by the project owner, never by the user.
    return user ? { id: user.id, role: user.app_metadata.role as string | undefined } : null;
  } : undefined,
  generate: ai ? async (message, json) => {
    const res = await ai.models.generateContent({
      model: GEMINI_MODEL || 'gemini-flash-latest',
      contents: message,
      config: {
        systemInstruction: 'You are the LifeOS assistant. Be brief and practical. You cannot read or change the user\'s records, so never claim that you did.',
        ...(json ? { responseMimeType: 'application/json' } : {}),
      },
    });
    return res.text ?? '';
  } : undefined,
});

const port = Number(PORT ?? 8787);
app.listen(port, host, (error?: Error) => {
  if (error) {
    console.error(`Could not start on port ${port}: ${error.message}`);
    process.exit(1);
  }
  console.log(`LifeOS API on http://${host}:${port}`);
});
