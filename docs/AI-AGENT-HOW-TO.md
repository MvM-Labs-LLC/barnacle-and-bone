# AI-Agent How-To Guide — Barnacle & Bone (`MvM-Labs-LLC/barnacle-and-bone`)

> **Standing Rule #1 (MvM Labs):** This guide is written specifically so any AI agent can fully automate edits, client rebrands, branch previews, Google Auth wiring, and Cloudflare Pages deployments for this repository without guessing.

---

## 1. Repository, Hosting & Vault Secrets
- **GitHub Org / Repo:** `MvM-Labs-LLC/barnacle-and-bone`
- **Branches:** `main` (primary showcase) and `preview/v1` (preview branch convention: `preview/<slug>`)
- **Cloudflare Pages Project:** `barnacle-and-bone` (Free Tier showcase/template — **not** a production custom domain)
- **Cloudflare Account (Side Project):** `a76161d8b8d38c444464e3033a779c47` (`Mvmlabsmail@gmail.com's Account`)
- **Cloudflare Token Secret:** `$CLOUDFLARE_SIDE_PROJECT_API_TOKEN` (Grok Bot Vault ID `12623813` — **NEVER** use `$CLOUDFLARE_API_TOKEN` for this project)
- **Demo Inquiries / Reservations Email:** `bbones.reservations@gmail.com` (Grok Bot Vault ID `12625187`)
- **Google Auth Config:** `GOOGLE_CLIENT_ID` in `assets/js/store.js` (`window.BARNACLE_CONFIG.GOOGLE_CLIENT_ID`)

---

## 2. File Map (5 Pages · Zero-Build Static Site)
```
barnacle-and-bone/
├── index.html                   # Landing ("Where the dock meets the menu.") + ~2.65s non-skippable fish intro
├── menu.html                    # Budget-friendly casual dockside menu (30 items) synced live with Owner 86'd toggles
├── contact.html                 # Interactive SVG dockside pier map + live Owner-synced hours + General Inquiry form -> bbones.reservations@gmail.com
├── reservations.html            # Calendar picker + hardcoded sample week of slots + Customer Sign-In (Loyalty + Appointments)
├── owner.html                   # Owner Dashboard (Google Auth + Demo Sign-In): Menu 86'd toggles, Hours editor, Top Loyalty Earners
├── assets/
│   ├── css/styles.css           # Bathymetric deep-sea blue design tokens & responsive layout
│   └── js/
│       ├── store.js             # Shared localStorage state + defaults + exact Loyalty math
│       ├── auth.js              # Google Identity Services scaffolding + one-click Demo Owner / Customer Sign-In
│       ├── water-canvas.js      # 60fps interactive deep-sea water caustic & pointer ripple canvas
│       ├── fish-intro.js        # ~2.65s non-skippable articulated fish crossing intro
│       └── site.js              # Page controllers (Menu, Map, Hours, Calendar, Inquiries, Loyalty, Owner Dashboard)
├── docs/AI-AGENT-HOW-TO.md      # This guide
└── README.md
```

---

## 3. Exact Loyalty Program Math (Do Not Drift)
Implemented in `assets/js/store.js` (`calcLoyalty`, `calcPointsForSpend`):
- **Base earn rate:** `1 point per $1 spent`
- **Double Points Days:** **Tuesday & Wednesday** (`2 points per $1 spent`)
- **Redemption:** `50 points = $5 credit` (`Math.floor(points / 50) * 5`)
- **Customer View (`reservations.html#loyalty`):** Displays points balance, redeemable `$5` credit blocks, progress bar toward next `$5`, Tue/Wed 2x indicator, demo check simulators, and upcoming booked appointments.
- **Owner View (`owner.html`):** Displays ranked **Top Loyalty Earners** leaderboard with visits, spend, points, and redeemable credits.

---

## 4. Enabling Live Google OAuth & Live Email Sending (When Moving Beyond Showcase)
1. **Google Auth (`owner.html` & `reservations.html`):**
   - Create an OAuth 2.0 Web Client ID in Google Cloud Console with Authorized JavaScript Origins set to `https://barnacle-and-bone.pages.dev` (and any custom client domain).
   - Paste the Client ID into `window.BARNACLE_CONFIG.GOOGLE_CLIENT_ID` in `assets/js/store.js`.
   - `assets/js/auth.js` automatically renders the live Google Sign-In button and decodes the JWT credential. Demo Owner / Customer Sign-In buttons remain available for quick prospect walkthroughs.
2. **Email Routing (`bbones.reservations@gmail.com`):**
   - Currently both `reservations.html` and `contact.html` confirm on-screen with confirmation codes and open a prefilled `mailto:bbones.reservations@gmail.com` `Email Dock Desk` button.
   - To add server-side email delivery on Cloudflare Pages, add `functions/api/inquiry.js` calling Resend or MailChannels and point the form handlers in `assets/js/site.js` to `POST /api/inquiry`.

---

## 5. Deploy Commands (Main & Preview Branches)
Always use a writable temp directory so Wrangler never hits `/node_modules/.cache`:

```bash
COMMIT_SHA=$(git rev-parse HEAD)
rm -rf /tmp/bb-deploy && mkdir -p /tmp/bb-deploy/site /tmp/bb-deploy/node_modules/.cache/wrangler
cp -r index.html menu.html contact.html reservations.html owner.html assets /tmp/bb-deploy/site/

# Deploy main showcase
(cd /tmp/bb-deploy && CLOUDFLARE_API_TOKEN="$CLOUDFLARE_SIDE_PROJECT_API_TOKEN" \
  CLOUDFLARE_ACCOUNT_ID="a76161d8b8d38c444464e3033a779c47" \
  npx --yes wrangler pages deploy ./site --project-name=barnacle-and-bone --branch=main --commit-hash="$COMMIT_SHA")

# Deploy preview/v1
(cd /tmp/bb-deploy && CLOUDFLARE_API_TOKEN="$CLOUDFLARE_SIDE_PROJECT_API_TOKEN" \
  CLOUDFLARE_ACCOUNT_ID="a76161d8b8d38c444464e3033a779c47" \
  npx --yes wrangler pages deploy ./site --project-name=barnacle-and-bone --branch=preview/v1 --commit-hash="$COMMIT_SHA")
```
