# ToolFence Dashboard

> The connector you route your connectors through.

Security dashboard for the ToolFence gateway. React + Vite + Tailwind v4 +
shadcn-style UI, backed by Supabase. Four panels:

1. **Connector Risk Map** — ~13 connectors scored on the lethal trifecta
   (private-data access × untrusted-content exposure × external-comms).
   Connectors hitting all three are flagged red. Edit `src/connectors.ts`.
2. **Live Decision Feed** — streams `audit_log` rows via Supabase Realtime,
   color-coded PASS / FLAG / BLOCK / REQUIRE_APPROVAL.
3. **Approval Queue** — `REQUIRE_APPROVAL` rows with Approve / Reject; each
   writes a resolution row back to `audit_log`.
4. **Audit Log** — the hash chain plus a "Chain verified ✓" badge that calls
   the screen service `GET /api/audit/verify` on load and on demand.

Runs against **demo fixtures with zero config** — without Supabase env vars it
shows sample rows so the UI looks alive. Set the env vars to go live.

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in (optional for demo mode)
npm run dev
```

## Environment variables

| Var | Required | Used by | Notes |
|-----|----------|---------|-------|
| `VITE_SUPABASE_URL` | for live mode | client + seed | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | for live mode | client | anon/public key |
| `VITE_SCREEN_VERIFY_URL` | for verify badge | client | screen service `/api/audit/verify` |
| `SUPABASE_SERVICE_ROLE_KEY` | for seeding only | `npm run seed` | server-only, never `VITE_`, never commit |

Without the first two, the app falls back to demo fixtures.

## Supabase setup

Create the table and turn on Realtime:

```sql
create table public.audit_log (
  id          bigint generated always as identity primary key,
  ts          timestamptz not null default now(),
  connector   text not null,
  action      text not null check (action in ('ingest','egress','approval')),
  decision    text not null check (decision in ('PASS','FLAG','BLOCK','REQUIRE_APPROVAL')),
  tool        text,
  reason      text,
  hash        text not null,
  prev_hash   text,
  detail      jsonb           -- { level: 1|2|3, reason: "..." } stamped by the screen service
);

-- Realtime for the Live Decision Feed
alter publication supabase_realtime add table public.audit_log;

-- RLS: allow the dashboard (anon) to read + insert approvals for the demo.
alter table public.audit_log enable row level security;
create policy "read"   on public.audit_log for select using (true);
create policy "insert" on public.audit_log for insert with check (true);
```

Seed sample rows (uses the service-role key to bypass RLS):

```bash
VITE_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed
```

## Deploy to Vercel

Vercel auto-detects Vite (build `npm run build`, output `dist`). From the
`dashboard/` folder:

```bash
npm i -g vercel
vercel        # first run links/creates the project (set root dir to dashboard/)
```

Set env vars (or paste them in the Vercel dashboard → Settings → Environment Variables):

```bash
vercel env add VITE_SUPABASE_URL
vercel env add VITE_SUPABASE_ANON_KEY
vercel env add VITE_SCREEN_VERIFY_URL
```

Then ship to production:

```bash
vercel --prod
```

## Env vars you must set (summary)

```
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
VITE_SCREEN_VERIFY_URL
```

> Only `VITE_`-prefixed vars reach the browser. The anon key is meant to be
> public; protect data with RLS. Never expose the service-role key client-side.
