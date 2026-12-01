# LASST — Astro + Keystatic (proof of concept)

The LASST WordPress site (ROAR theme) migrated to a static **Astro** site whose
content lives as files in this repo, edited through **Keystatic** — a free,
open-source, Git-based CMS with a page builder (add / drag / edit blocks).

Local-only PoC: no hosting is set up. Everything runs on your machine.

## Run it

```bash
npm install
npm run dev        # site:   http://localhost:4321
                   # editor: http://localhost:4321/keystatic/
npm run build      # validate all content + build static site into dist/ + search index
npm run preview    # serve dist/ (search works here, not in dev)
```

## How editing works

1. Open `/keystatic/` → **Pages** → a page.
2. **Page content** is the list of blocks (Hero, Cards, Feature boxes, …).
   Drag the handle to reorder, **Add** to insert, click a block to edit it.
3. **Save** writes the change straight to `src/content/…` (YAML/Markdown).
4. Commit and push the changed files — that is the "publish" step.

Or ask Claude: open a GitHub issue / comment `@claude change …` (see
`.github/workflows/claude.yml`, needs the Claude GitHub App + an
`ANTHROPIC_API_KEY` secret). Claude follows `CLAUDE.md`.

## Layout

| Path | What |
|---|---|
| `keystatic.config.ts`, `src/keystatic/` | Content model (single source of truth for editor **and** build) |
| `src/content/` | The content: pages, posts, team, site settings |
| `src/components/blocks/` | One Astro component per block (ports of `roar/inc/blocks/*`) |
| `src/pages/[...slug].astro` | Generates every page/post URL |
| `public/theme/` | ROAR's compiled CSS/JS, reused as-is for visual parity |
| `public/uploads/cms/<entry>/` | Images used by image fields (per entry — Keystatic requirement) |
| `public/uploads/files/` | Linked files (PDFs) |
| `scripts/export/wp-export.php` | Read-only WP-CLI export of a ROAR site |
| `scripts/migrate/` | WordPress → files importer (generic ACF un-flattener + per-block mappers) |

## Re-running the migration

```bash
# 1. export (from the WordPress root, with Local's PHP + WP-CLI)
wp eval-file <repo>/scripts/export/wp-export.php <repo>/.wp-export/wp-export.json
# 2. import (overwrites src/content and public/uploads!)
npm run migrate -- .wp-export/wp-export.json "<path to wp-content/uploads>"
```

The report lands in `.wp-export/migration-report.md` (unmapped blocks, unknown
ACF values, missing media, notes).
