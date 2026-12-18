# AI-Agent How-To Guide — Barnacle & Bone (`MvM-Labs-LLC/barnacle-and-bone`)

> **Standing Rule #1 (MvM Labs):** This guide is written specifically so any AI agent can fully automate edits, client rebrands, branch previews, and Cloudflare Pages deployments for this repository without guessing.

---

## 1. Repository & Hosting Overview
- **GitHub Org / Repo:** `MvM-Labs-LLC/barnacle-and-bone`
- **Default / Showcase Branch:** `main`
- **Preview Branch Convention:** `preview/<name>` (initial preview branch: `preview/v1`)
- **Hosting Platform:** Cloudflare Pages (Free Tier — Showcase / Template, **not** a production custom domain)
- **Cloudflare Account:** Side-project account (`a76161d8b8d38c444464e3033a779c47`, `Mvmlabsmail@gmail.com's Account`)
- **Cloudflare Pages Project Name:** `barnacle-and-bone`
- **Required Secret (Vault Env):** `$CLOUDFLARE_SIDE_PROJECT_API_TOKEN` (**NEVER** use `$CLOUDFLARE_API_TOKEN` for this project — that belongs to Matt's primary Cloudflare account.)
- **Demo Inquiries / Reservations Email:** `bbones.reservations@gmail.com` (Matt manages this Gmail manually for the demo restaurant owners.)

---

## 2. File Layout (Zero-Build Static Site)
This site is intentionally pure static HTML/CSS/Vanilla JS so deploys are instant (<10s), zero-dependency, and trivially portable for any restaurant client:

```
barnacle-and-bone/
├── index.html                   # Landing page + non-skippable fish intro overlay
├── menu.html                    # Full 7-category dockside menu + live category filters
├── contact.html                 # Contact + #reservations form + boat-slip docking info
├── assets/
│   ├── css/styles.css           # Bathymetric deep-sea design tokens & responsive layout
│   └── js/
│       ├── water-canvas.js      # 60fps interactive deep-sea caustic & ripple canvas
│       ├── fish-intro.js        # ~2.65s non-skippable articulated fish crossing intro
│       └── site.js              # Mobile nav, menu filters, reservation & inquiry handlers
├── docs/
│   └── AI-AGENT-HOW-TO.md       # This guide
└── README.md
```

---

## 3. How to Rebrand or Customize for a Prospective Restaurant Client
1. **Create a client preview branch** from `main` (never overwrite `main` for a single prospect):
   ```bash
   git checkout main && git pull
   git checkout -b preview/<client-slug>
   ```
2. **Update Brand Identity & Palette:**
   - Color tokens live at the top of `assets/css/styles.css` under `:root` (`--abyss`, `--pelagic`, `--seafoam`, `--brass`, `--driftwood`).
   - Brand name, slogan, and inline SVG fishbone emblem live in the header/footer of `index.html`, `menu.html`, and `contact.html`.
3. **Update Menu & Pricing:**
   - Edit `menu.html` inside each `<div class="menu-category" data-menu-category="...">` block.
   - Category filter buttons (`data-menu-filter`) automatically count visible `.menu-item` cards via `assets/js/site.js`.
4. **Update Contact Email & Reservations:**
   - Replace `bbones.reservations@gmail.com` in `index.html`, `menu.html`, `contact.html`, and `assets/js/site.js`.
   - When a client purchases the site, connect `#reservation-form` and `#inquiry-form` to a Cloudflare Pages Function (`functions/api/reserve.js`) or Supabase/Resend endpoint.
5. **Tune Intro Animation / Water Canvas:**
   - Intro duration (`DURATION = 2650` ms) and `SESSION_KEY` live in `assets/js/fish-intro.js`. Keep it non-skippable (no skip button) unless the client explicitly requests otherwise.
   - Interactive water ripples and caustic bands live in `assets/js/water-canvas.js`.

---

## 4. How to Deploy to Cloudflare Pages (Main & Preview Branches)
Always scope `CLOUDFLARE_API_TOKEN` to `$CLOUDFLARE_SIDE_PROJECT_API_TOKEN` on the command itself:

### Deploy `main` (Primary Showcase URL)
```bash
CLOUDFLARE_API_TOKEN="$CLOUDFLARE_SIDE_PROJECT_API_TOKEN" \
CLOUDFLARE_ACCOUNT_ID="a76161d8b8d38c444464e3033a779c47" \
npx --yes wrangler pages deploy . \
  --project-name=barnacle-and-bone \
  --branch=main \
  --commit-dirty=true
```

### Deploy a Preview Branch (e.g. `preview/v1`)
```bash
CLOUDFLARE_API_TOKEN="$CLOUDFLARE_SIDE_PROJECT_API_TOKEN" \
CLOUDFLARE_ACCOUNT_ID="a76161d8b8d38c444464e3033a779c47" \
npx --yes wrangler pages deploy . \
  --project-name=barnacle-and-bone \
  --branch=preview/v1 \
  --commit-dirty=true
```

---

## 5. Verification & QA Checklist Before Reporting Done
1. Verify HTTP 200 on both the main `*.pages.dev` URL and the branch preview URL across `/`, `/menu.html`, and `/contact.html`.
2. Capture headless Chrome screenshots at desktop (`1440x900`) and mobile (`390x844`) after the ~2.7s fish intro completes (wait ~3.5s before screenshot) and visually inspect them for contrast, alignment, and zero horizontal overflow.
3. Update the **"Sync status"** line on the project's Notion page in **MvM Labs Projects** with the latest branch, commit SHA, and live URLs, signed with `[Agent Name, Date Time ET]`.
