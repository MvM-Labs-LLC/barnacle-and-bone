# AI-Agent How-To Guide — Barnacle & Bone (`MvM-Labs-LLC/barnacle-and-bone`)

> **Standing Rule #1 (MvM Labs):** This guide is written so any AI agent can repeatably delegate builds to Claude Pro (Opus 5.5), supervise/merge the output, run Cloudflare D1 migrations, configure Cloudflare Pages bindings & secrets, deploy to `preview/v1` first, and run live end-to-end verification without guessing.

---

## 1. Repository, Hosting, D1 & Vault Secrets
- **GitHub Org / Repo:** `MvM-Labs-LLC/barnacle-and-bone`
- **Branches:** `preview/v1` (staging/verification — ALWAYS deploy & verify here first) and `main` (production showcase — merge ONLY after Matt approves `preview/v1`)
- **Cloudflare Account (Side Project):** `a76161d8b8d38c444464e3033a779c47` (`Mvmlabsmail@gmail.com's Account`)
- **Cloudflare Pages Project:** `barnacle-and-bone`
  - Preview URL: `https://preview-v1.barnacle-and-bone.pages.dev`
  - Production URL: `https://barnacle-and-bone.pages.dev`
- **Cloudflare D1 Database:** `barnacle-bone-db` (UUID: `c329d778-4139-4bf1-83a0-96b3bca40f07`, binding `DB`)
  - Dashboard path: Left sidebar -> **Storage & Databases** -> **D1 SQL Database** -> `barnacle-bone-db`
- **Vault Secrets (NEVER print, echo, log, or commit):**
  - `$CLOUDFLARE_SIDE_PROJECT_API_TOKEN` (NEVER use `$CLOUDFLARE_API_TOKEN` for this project)
  - `$BARNACLE_GOOGLE_CLIENT_ID` -> Pages env var `GOOGLE_CLIENT_ID`
  - `$BARNACLE_GOOGLE_CLIENT_SECRET` -> Pages secret `GOOGLE_CLIENT_SECRET`
  - `$GH_TOKEN` -> GitHub push access
  - Optional future secrets (do NOT reuse FLM keys): `RESEND_API_KEY` (Barnacle-specific Resend key for booking/reset emails) and `OWNER_SETUP_TOKEN` (one-time random token to bootstrap the owner email/password account on `/owner`, then delete after use)
- **Demo Inquiries / Owner Email:** `bbones.reservations@gmail.com`

---

## 2. File Map (6 Pages + Cloudflare Pages Functions + D1)
```
barnacle-and-bone/
├── index.html                           # Landing ("Where the dock meets the menu.") + fish intro
├── menu.html                            # Dockside menu synced live with Owner Menu Editor & 86'd toggles
├── contact.html                         # Interactive SVG pier map + live Owner-synced hours + Inquiry form
├── reservations.html                    # Live D1 7-day reservation calendar + booking form + loyalty snapshot
├── owner.html                           # Owner Dashboard: click-to-edit Menu Editor, Hours, Daily Reservations, Loyalty, Google + Email/Password Auth
├── account.html                         # Dedicated Customer Account & Loyalty page (Google + Email/Password Auth + Forgot/Reset Password)
├── schema.sql                           # Idempotent D1 schema (slot_inventory, reservations, users, auth_sessions, password_resets)
├── wrangler.toml                        # Pages + D1 binding (DB -> barnacle-bone-db) + non-secret runtime vars
├── functions/
│   ├── _shared/auth.js                  # Shared PBKDF2-SHA256 (100k iter), session cookie, lockout & reset helpers (no route exports)
│   └── api/
│       ├── config.js                    # GET /api/config -> { googleClientId }
│       ├── slots.js                     # GET /api/slots -> 7-day availability from D1 (auto-seeds missing dates)
│       ├── reservations.js              # POST /api/reservations -> atomic seat decrement + insert + optional Resend email
│       ├── owner/reservations.js        # GET /api/owner/reservations -> daily board (full PII only for verified owner cookie or Google ID token)
│       └── auth/
│           ├── register.js              # POST /api/auth/register (customer sign-up or one-time owner bootstrap)
│           ├── login.js                 # POST /api/auth/login (5-fail -> 15-min HTTP 429 lockout)
│           ├── logout.js                # POST /api/auth/logout
│           ├── me.js                    # GET /api/auth/me?role=owner|customer
│           ├── forgot-password.js       # POST /api/auth/forgot-password (non-enumerating, 30-min token)
│           └── reset-password.js        # POST /api/auth/reset-password (single-use token, revokes all sessions)
├── assets/
│   ├── css/styles.css                   # Base bathymetric CSS + V3 & V4 append-only sections
│   └── js/
│       ├── store.js                     # Shared localStorage state + menu defaults + Loyalty math
│       ├── auth.js                      # Google Identity Services + D1 Email/Password + Demo fallback
│       ├── water-canvas.js              # Interactive deep-sea water canvas
│       ├── fish-intro.js                # Non-skippable articulated fish intro
│       └── site.js                      # Shared UI, Live Menu, Map, D1 Slots, Loyalty, Auth & Owner controllers
└── docs/AI-AGENT-HOW-TO.md              # This guide
```

---

## 3. Repeatable Claude Pro (Opus 5.5) Delegation Workflow
Per MvM Labs delegation policy, route non-critical implementation work (code scaffolding, UI components, copy, docs) to Claude first (via the signed-in Claude browser session, Mistral API as fallback), and keep orchestration, code review, secrets, D1 migrations, GitHub commits, Cloudflare deploys, Notion logging, and live QA in-house:
1. **Lock the spec first** (Mandatory Grill-First Prompt Gate — zero execution before Matt approves the spec).
2. **Send a structured build brief** requesting exact `FILE: <path>` sections with vanilla HTML/CSS/JS, zero external dependencies, and idempotent D1 SQL. For CSS additions, specify append-only sections so base tokens stay intact.
3. **Save the verbatim Claude transcript** to `/home/box/Downloads/`, extract each reply separately, and overlay follow-up replies carefully:
   - Strip any Claude UI chrome / private-use unicode icons / trailing commentary.
   - Verify overlapping files preserve all earlier deliverables.
   - Run `node --check` on every browser `.js` file and `node --input-type=module --check` on every `functions/**/*.js` file.
   - Verify `wrangler.toml` has `database_id = "c329d778-4139-4bf1-83a0-96b3bca40f07"` and `schema.sql` is idempotent.

---

## 4. Cloudflare D1 Migration & Pages Bindings Setup
1. **Run D1 migration remotely:**
   ```bash
   CLOUDFLARE_API_TOKEN="$CLOUDFLARE_SIDE_PROJECT_API_TOKEN" \
   CLOUDFLARE_ACCOUNT_ID="a76161d8b8d38c444464e3033a779c47" \
   npx wrangler d1 execute barnacle-bone-db --remote --file=schema.sql --yes
   ```
2. **Verify D1 tables:**
   ```bash
   CLOUDFLARE_API_TOKEN="$CLOUDFLARE_SIDE_PROJECT_API_TOKEN" \
   CLOUDFLARE_ACCOUNT_ID="a76161d8b8d38c444464e3033a779c47" \
   npx wrangler d1 execute barnacle-bone-db --remote \
     --command "SELECT type, name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%';"
   ```
   Expected 5 tables: `auth_sessions`, `password_resets`, `reservations`, `slot_inventory`, `users`.
3. **Configure Pages bindings & secrets (PATCH `/accounts/{id}/pages/projects/barnacle-and-bone`):**
   - Bind D1 `DB` -> `c329d778-4139-4bf1-83a0-96b3bca40f07` on both `preview` and `production`.
   - Set `GOOGLE_CLIENT_ID` = `$BARNACLE_GOOGLE_CLIENT_ID` (`plain_text`), `GOOGLE_CLIENT_SECRET` = `$BARNACLE_GOOGLE_CLIENT_SECRET` (`secret_text`), plus `OWNER_EMAIL`, `NOTIFY_EMAIL`, `RESTAURANT_TZ`, `DEFAULT_TABLES_PER_SLOT`, `RESEND_FROM`.
   - Google Cloud Console OAuth 2.0 Web Client origins must include `https://preview-v1.barnacle-and-bone.pages.dev` and `https://barnacle-and-bone.pages.dev`.

---

## 5. Preview-First Git & Deploy Flow
**ALWAYS deploy and verify on `preview/v1` first. Never merge or deploy `main` without Matt's explicit approval.**

```bash
cd /workspace/barnacle-and-bone
git checkout preview/v1
git add -A
git commit -m "Describe verified change"
git push origin preview/v1

CLOUDFLARE_API_TOKEN="$CLOUDFLARE_SIDE_PROJECT_API_TOKEN" \
CLOUDFLARE_ACCOUNT_ID="a76161d8b8d38c444464e3033a779c47" \
npx wrangler pages deploy . --project-name=barnacle-and-bone --branch=preview/v1
```

---

## 6. Live End-to-End Verification Checklist (Run After Every Deploy)
1. **Pages HTTP 200:** `/`, `/menu`, `/contact`, `/reservations`, `/owner`, `/account`.
2. **Public config:** `GET /api/config` returns non-empty `googleClientId` (never print full secret values).
3. **Live D1 slots:** `GET /api/slots` returns `source: "d1"` and 7 days x 7 slots (49 rows seeded in `slot_inventory`).
4. **Live booking round-trip:** `POST /api/reservations` returns HTTP 201 + confirmation code; re-fetching `GET /api/slots` confirms `seatsLeft` decremented by 1; clean up the test booking row and restore `seats_left` in D1 afterward.
5. **Hardened auth round-trip:**
   - `GET /api/auth/me?role=customer` returns 401 when unauthenticated.
   - `POST /api/auth/register` rejects weak passwords (HTTP 400).
   - Valid registration -> `GET /api/auth/me` (200) -> `POST /api/auth/logout` -> `POST /api/auth/login` (200) -> clean up test user/session rows in D1.
6. **No source leakage:** `GET /_shared/auth` and `GET /functions/_shared/auth.js` do NOT return JavaScript source code.

---

## 7. Exact Loyalty Program Math (Do Not Drift)
- **Base earn rate:** `1 point per $1 spent`
- **Double Points Days:** **Tuesday & Wednesday** (`2 points per $1 spent`)
- **Redemption:** `50 points = $5 credit` (`Math.floor(points / 50) * 5`)
