# Kybernetes

Your personal business development manager. (Greek κυβερνήτης: the helmsman.)

Personal command center that remembers every stream of work, where you left off, and the next move.
A BDM assistant (Claude) writes your daily brief, flags anything going quiet, files quick captures,
and runs a weekly review.

Stack: Vite + React + TypeScript + Tailwind PWA, Supabase (Postgres, auth, Edge Functions, Cron).

## 1. Supabase project (free tier)

1. Create a project at supabase.com.
2. Authentication → URL Configuration: set Site URL to your app URL (and add `http://localhost:5173` for dev).
3. Apply the migrations, either:
   - **CLI:** `npx supabase login`, `npx supabase link --project-ref YOUR_REF`, `npx supabase db push`
   - **Dashboard:** paste each file in `supabase/migrations/` into the SQL editor, in name order.
   Skip `..._cron.sql` until step 3 below if you aren't setting up the BDM yet.

## 2. Run the app

```bash
cp .env.example .env      # fill in project URL and anon/publishable key (Project Settings → API)
npm install
npm run dev
```

Sign in with the email link, then Settings → **Add my starting streams** to load all your streams.

## 3. Turn on the BDM assistant (optional, pay-as-you-go)

```bash
npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
npx supabase secrets set CRON_SECRET=$(openssl rand -hex 24)
npx supabase functions deploy bdm --no-verify-jwt
```

`--no-verify-jwt` is intentional: the function checks the user's login itself so that the
scheduled job can call it with `CRON_SECRET` instead.

For scheduled briefs, add two Vault secrets in the SQL editor, then apply `..._cron.sql`:

```sql
select vault.create_secret('https://YOUR-REF.supabase.co', 'project_url');
select vault.create_secret('THE-SAME-CRON_SECRET-VALUE', 'cron_secret');
```

Schedules (Perth time, UTC+8): daily brief 6:30 AM, weekly review Sunday 6 PM. Change the cron
lines in the migration if you're in another timezone.

Without an API key everything still works except the brief, filing suggestions, Resume me,
weekly review and Ask BDM, which hide or show a "not set up" note.

Set a monthly spend limit in the Anthropic console.

## 4. Deploy

Vercel or Netlify, free tier: import the repo, build command `npm run build`, output `dist`,
add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` env vars. Add a SPA rewrite
(`/*` → `/index.html`; `vercel.json` included). Open the site on your phone and "Add to Home screen".

## Day job boundary

There is no place in this app for day-job information. Settings → **Blocked words** holds words
that are refused before anything is saved (captures, notes, names, job titles, BDM questions).
That list is stored only in the browser on that device, so set it on each device you use.

## Layout

```
src/pages/        Today, Streams, StreamDetail, Jobs, People, PersonDetail, AskBdm, Weekly, Settings
src/lib/api.ts    all database reads and writes
src/lib/bdm.ts    calls to the BDM Edge Function
supabase/migrations/   schema, seed function, cron
supabase/functions/bdm Edge Function (Claude)
```
