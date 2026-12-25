# Run LifeOS in VS Code

## Part 1: Install once

1. Install **Node.js LTS** (version 22 or newer) from https://nodejs.org
2. Install **VS Code** from https://code.visualstudio.com

## Part 2: Open the project

1. Unzip `lifeos.zip`.
2. In VS Code choose **File > Open Folder** and select the `lifeos` folder (the one containing `package.json`).
3. Open a terminal: **Terminal > New Terminal**.

## Part 3: Run it

1. Install packages (needs internet, first time only):

       npm install

2. Start the app:

       npm run dev

3. Open http://localhost:5173 in your browser.
4. To stop, click in the terminal and press **Ctrl + C**.

No account or key is needed. Your data is saved in this browser.

## Part 4 (optional): Login and cloud sync with Supabase

1. Create a free project at https://supabase.com
2. Open **SQL Editor**. Paste `supabase/migrations/0001_init.sql` and click **Run**. Then do the same with `0002_more_collections.sql`.
3. In **Project Settings > API**, copy the Project URL and the anon (publishable) key.
4. Copy `client/.env.example` to `client/.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Copy `server/.env.example` to `server/.env` and fill in `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
6. In **Authentication > URL Configuration**, set the Site URL to `http://localhost:5173`.
7. For Google sign-in, enable Google under **Authentication > Providers** and add your Google OAuth client details.
8. Stop the app and run `npm run dev` again.

Never use the `service_role` or secret key, and never commit `.env` files.

## Part 5 (optional): Gemini AI

1. Create a key at https://aistudio.google.com/apikey (check the current free limits).
2. Put it in `server/.env` as `GEMINI_API_KEY=...`
3. Restart, open **Assistant**, and tick the Gemini box.

## Part 6 (optional): Google Calendar, Gmail and Drive

1. Go to https://console.cloud.google.com and create a project.
2. Under **APIs & Services > Library**, enable **Google Calendar API**, **Gmail API** and **Google Drive API**.
3. Set up the **OAuth consent screen** (External, Testing) and add your own email under **Test users**.
4. Under **Credentials**, create an **OAuth client ID** of type **Web application**.
5. Add `http://localhost:5173` under **Authorised JavaScript origins**.
6. Put the client ID in `client/.env` as `VITE_GOOGLE_CLIENT_ID=...`
7. Restart, then open **Integrations**. Allow pop-ups.

Google requires app verification before people outside your test list can use Gmail access.

## Part 7 (optional): Admin page

1. Complete Part 4.
2. Add `SUPABASE_SERVICE_ROLE_KEY` to `server/.env`. It is secret: never put it in `client/`.
3. In the Supabase SQL Editor, make yourself admin (use your email):

       update auth.users
       set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'
       where email = 'you@example.com';

4. Sign out, sign in again, and open **Admin**.

## Run the production version

    npm run build
    npm start

Then open http://localhost:8787. Set `CLIENT_ORIGIN=http://localhost:8787` in `server/.env` if you use Supabase, and add that address in Supabase and Google too.

## Check that everything is healthy

    npm run typecheck
    npm test
    npm run build

## If something goes wrong

| Problem | Fix |
|---|---|
| `npm` is not recognised | Install Node.js, then close and reopen VS Code |
| PowerShell says scripts are disabled | In the terminal dropdown choose **Command Prompt** |
| Port 5173 is busy | Stop the other app, or use the address Vite prints |
| Port 8787 is busy | Change `PORT` in `server/.env` and the proxy in `client/vite.config.ts` |
