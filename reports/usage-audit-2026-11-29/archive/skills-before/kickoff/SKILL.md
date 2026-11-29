---
name: kickoff
description: Start a new project properly before any feature code — interview the user, then write the project CLAUDE.md, docs/PLAN.md (architecture + slice roadmap), guards and CI. Use when the user says "new project", "start a project", "/kickoff", or wants to plan an app before building. Defaults to a static plain-JS / PWA web app.
---

# /kickoff — plan first, build second

Why this exists: in the two previous projects, every expensive problem was a decision made
too late — a 13,753-line main.js (3 weeks to split), eager JS-global data (7 perf branches),
manual cache bumps, no `main` branch, guards added months in, a design system 3.5 months in,
and 11 planning briefs written mid-project. This skill makes those decisions on day one.

Run it on Opus (planning). Do NOT write feature code in this session.

## Step 1 — Interview (AskUserQuestion, max 4 questions per call, 2–3 calls total)
Ask only what cannot be defaulted. Cover:
1. **What and who:** one-sentence purpose, primary user, the 3 core jobs they do, the device
   (phone-first?), offline needed?
2. **Scope:** what is explicitly out of scope for v1; the first thing that must work end to end.
3. **Data:** sources (with links — never research blind), size, how often it changes,
   who curates it, any user-entered data (→ privacy: stays on device by default).
4. **Look and feel:** 1–3 reference sites/apps, tone, light/dark, languages.
5. **Hosting:** GitHub Pages (default) or other; domain.
Offer a recommended option first on every question. Record answers verbatim in PLAN.md.

## Step 2 — Decide architecture (defaults; change only with a reason recorded in PLAN.md)
- Plain ES modules, no build step. `index.html` → `js/app.js` (router, ≤300 lines) →
  `js/screens/<name>.js` (one per screen) + `js/lib/` (shared helpers).
- File ceiling 1,500 lines, enforced by `scripts/check.py`.
- Data as JSON in `data/`, fetched lazily by the screen that needs it; self-hosted (no CDN
  for anything the UI needs to work).
- Styling: `css/tokens.css` (colour, type scale, spacing, radius — decided NOW, light+dark)
  + `css/app.css`. No inline styles.
- PWA (if offline): `sw.js` reads `asset-manifest.json`; `version` from
  `scripts/build-manifest.py` names the cache. User media lives in a separate cache that is
  never deleted on deploy.
- State: one `js/lib/store.js` with a schema version and migrations from v1.
- Verification: headless Chrome over CDP for layout/screenshots at 375px and desktop; the
  in-app browser pane is always hidden and cannot measure layout.

## Step 3 — Write the files
Create the project folder under `/Users/zim/Claude Code/<name>` (ask for the name).
`git init -b main`. Then write:

1. **`CLAUDE.md`** (≤150 lines, the single source of truth for this project):
   purpose (2 lines) · stack and "no Node locally; `jsc -m` parses" · folder layout ·
   commands (`python3 scripts/check.py`, `python3 scripts/build-manifest.py`, how to preview)
   · conventions (module per screen, tokens only, data lazy) · branch policy (`main`
   integration, `feat/<slice>` branches, stack branches that share lines, delete after merge)
   · "start each session from docs/HANDOFF.md" · known gotchas (add as they happen).
2. **`docs/PLAN.md`:** interview answers · goals / non-goals · architecture decisions with
   one-line reasons · data sources with links · design tokens · **slice roadmap**: numbered
   slices, each shippable in ONE session, each with: goal, files touched, done criterion
   (observable on screen), and verification step. First slice = skeleton that deploys.
3. **`docs/HANDOFF.md`:** initial entry pointing at slice 1, with its ready-to-paste prompt.
4. **`scripts/check.py`** and **`scripts/build-manifest.py`** — copy from this skill's
   `templates/`. **`.github/workflows/guards.yml`** — copy from `templates/`, then pin the
   actions to commit SHAs.
5. **`.gitignore`:** `.DS_Store`, `*.bak`, `.claude/settings.local.json`, `node_modules/`,
   scratch folders.
6. **`.claude/launch.json`:** one static-server entry (`python3 -m http.server <port>`).

## Step 4 — Prove it and hand off
- Run `python3 scripts/check.py` (must pass on the empty skeleton).
- Negative test: add a file with a syntax error → check must FAIL; remove it.
- First commit on `main` (authorised by the user running /kickoff), then push if a remote
  exists. All later work goes through `feat/*` branches and PRs.
- End with: the slice list (one line each) and the slice-1 prompt. Tell the user to open a
  **new session** (Sonnet) and run `/slice`.
