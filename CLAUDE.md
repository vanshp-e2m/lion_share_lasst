# LASST website — instructions for Claude

This is the LASST (Legal Advocates for Safe Science and Technology) website: an
Astro static site whose content lives in files in this repo. People ask for
content changes in GitHub issues/PR comments ("@claude …"). Your job is to make
the change in the content files and open a pull request.

## Golden rules
1. **Content requests change content files only** — `src/content/**` and media in
   `public/uploads/**`. Never edit components, layouts, CSS or config for a
   content request. If a request truly needs a code/design change, say so in the
   PR/issue and stop.
2. **Keep the schema.** Every file must match `keystatic.config.ts` (+ the block
   definitions in `src/keystatic/blocks.ts`). Don't invent fields or block types.
3. **Verify before opening the PR:** run `npm run build`. It reads every content
   file through Keystatic's validator — a bad edit fails the build. Fix it, don't
   skip it.
4. **Small, reviewable diffs.** Change only what was asked. Don't reformat files.
5. In the PR description, list each page/post changed and its URL.

## Where content lives
| What | File | URL |
|---|---|---|
| Pages | `src/content/pages/<name>.yaml` (`path:` field = URL) | e.g. `/who-we-are/` |
| Blog posts | `src/content/posts/<slug>.mdoc` (YAML frontmatter + Markdown body) | `/YYYY/MM/DD/<slug>/` from `date` |
| Team members | `src/content/team/<slug>.yaml` (`group`: `staff` or `board-members`, `order` = position) | shown by Team blocks |
| Header/footer, menus, logos, copyright | `src/content/settings/site.yaml` | every page |
| Redirects | `public/_redirects` (`/from /to 301`) | — |

## Pages are lists of blocks
A page's `blocks:` is an ordered list; order on the page = order in the file.
Each item is `{ discriminant: <type>, value: { …fields } }`. Types:

- `hero` — banner. `value.content` is itself a list of `heading` / `paragraph` /
  `list` / `buttons` / `icon` items. `media` = image/video and its position.
- `textColumns` — heading + columns of rich text (`columns[].text`).
- `features` — intro (`intro.heading`, `intro.text`, …) + `items[]` boxes.
- `team` — shows people from the Team collection (by `group`, or `people` list).
- `cards` — `cards[]`; "Detailed" cards have an image, text, button and a popup.
- `cta` — heading, text, `buttons[]`.
- `latestPosts` — newest `count` blog posts.
- `contactForm` — contact form; `formAction` = where submissions go.
- `general` — long-form rich text sections with links and downloads.
- `html` — raw embed code (e.g. the legal policy embeds). Avoid adding new ones.

Copy the shape of an existing block of the same type when adding one.

## Text formats
- **Rich text** fields (`text` in textColumns, `popup.body`, `body`, team `bio`,
  post bodies) are Markdown (Markdoc). No raw HTML in them.
- **Headings** use `*asterisks*` for the highlighted (coloured) words and a
  newline for a line break: `text: "What We *Do*"`.
- **Buttons/links**: `{ label, url, newTab, style, size }`. Internal links are
  paths like `/contact-us/`; leave `style`/`size` as on similar buttons.
- Use YAML block scalars (`|-`) for multi-line text.
- **Indented paragraphs** in post bodies (e.g. quoted text): wrap them in
  `{% indent level="1" %}` … `{% /indent %}` (level 1–3 = 40/80/120px), with a
  blank line after the opening tag and before the closing one.

## Images and files
- **Image fields** (`image: { src, alt }`, team `photo`, settings logos) must be
  stored per entry or the editor will drop them:
  - page/post/team entry `<slug>` → file `public/uploads/cms/<slug>/<name>`,
    value `src: /uploads/cms/<slug>/<name>`
  - site settings → `public/uploads/cms/<name>`, value `/uploads/cms/<name>`
- Always write meaningful `alt` text for new images.
- Files that are only **linked** (PDFs in text, button URLs) go in
  `public/uploads/files/<name>` and are linked as `/uploads/files/<name>`.

## Posts
Frontmatter fields: `title`, `date` (`YYYY-MM-DDTHH:mm`), `excerpt` (optional;
auto-generated from the first 20 words if empty), `image`, `externalLink`
(cards link there instead), `categories`, `author`, `seo`. Body = Markdown.
The file name is the slug and, with the date, the URL — don't rename existing
posts (it breaks links); add a redirect if you must.

## Commands
- `npm run dev` — site at http://localhost:4321, editor at http://localhost:4321/keystatic/
- `npm run build` — validate everything + build `dist/` + search index
- `npm run preview` — serve the built site
- `npm run migrate` — re-import from the WordPress export (overwrites content!
  only for the original migration, never for a content request)
