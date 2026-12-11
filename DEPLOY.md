# LASST website — deployment guide (for DevOps)

**What this is:** the full, editable source of the LASST website (Astro static
site). The client edits content files on GitHub; every commit to `main` is built
and uploaded to the web server automatically.

**Important — do not upload this folder to the server as-is.** The server must
serve the *built* site (`dist/`), which is produced by `npm run build`. The
deploy workflow below does that for you on every commit.

```
Client edits a file on GitHub → commit to main → GitHub Action: npm ci + npm run build
→ rsync dist/ to the server → nginx serves it (live in ~1–2 minutes)
```

---

## 1. Requirements

| | |
|---|---|
| Build | Node.js **22** + npm (only on GitHub Actions — nothing to install on the server) |
| Server | Any web server that serves static files. Config for **nginx** is in `deploy/nginx.conf` |
| Server software needed | `nginx`, `rsync`, SSH access for one deploy user |
| Runtime | None. No PHP, no Node, no database on the server |

## 2. Put the code on GitHub

1. Create a repository in your GitHub organisation (or reuse the existing one).
2. Push the contents of this zip to its `main` branch:
   ```bash
   cd lasst-astro
   git init -b main
   git add -A
   git commit -m "LASST website source"
   git remote add origin git@github.com:<org>/<repo>.git
   git push -u origin main          # add --force only if replacing an old repo's content on purpose
   ```
3. Give the client (and anyone who edits content) **Write** access:
   Settings → Collaborators and teams.

## 3. Turn on automatic deploys

On the server:

1. Create the web root and a deploy user that owns it, e.g.
   ```bash
   sudo mkdir -p /var/www/lasst
   sudo chown deploy:deploy /var/www/lasst
   ```
2. Create an SSH key pair for the deploy (no passphrase); add the **public**
   key to `~deploy/.ssh/authorized_keys`.

In the GitHub repository → **Settings → Secrets and variables → Actions**:

| Type | Name | Value |
|---|---|---|
| Secret | `DEPLOY_HOST` | server hostname or IP |
| Secret | `DEPLOY_USER` | `deploy` (the user above) |
| Secret | `DEPLOY_SSH_KEY` | the **private** key, whole file incl. `-----BEGIN…` / `-----END…` lines |
| Secret | `DEPLOY_PATH` | `/var/www/lasst` (absolute, at least two levels deep — the workflow refuses `/` or `/var`) |
| Secret (optional) | `DEPLOY_PORT` | SSH port if not 22 |
| Secret (recommended) | `DEPLOY_KNOWN_HOSTS` | output of `ssh-keyscan <host>` |
| **Variable** | `DEPLOY_ENABLED` | `true` — the workflow does nothing until this is set |

Then: **Actions → Deploy → Run workflow** for the first deploy. After that it
runs on every push to `main`.

> The upload uses `rsync --delete`: files in `DEPLOY_PATH` that are not part of
> the build are removed. Use a dedicated folder for this site only.

## 4. nginx

1. Copy `deploy/nginx.conf` into your nginx config (e.g.
   `/etc/nginx/sites-available/lasst`, then enable it).
2. Change the two lines marked `CHANGE`: `server_name` and `root`
   (`root` must equal `DEPLOY_PATH`).
3. Add HTTPS as you normally do (certbot etc.).
4. `sudo nginx -t && sudo systemctl reload nginx`

The config already contains: clean URLs (`/who-we-are/`), the custom 404 page,
the four redirects from the old WordPress site, and long caching for `/_astro/`.

## 5. Check it works

| Open | Expect |
|---|---|
| `/` | Home page with styles and images |
| `/who-we-are/`, `/blog/`, `/contact-us/` | Pages load |
| `/who-we-are` (no slash) | 301 → `/who-we-are/` |
| `/search/` → type "OpenAI" | Search results appear |
| `/team/anything` | 301 → `/who-we-are/` |
| `/transparency` | 301 → `/ai-safety-whistleblower-legal-defense-fund/` |
| `/transparency/dod-ai-contracts/` | Page loads (must **not** redirect) |
| `/does-not-exist/` | Site's own 404 page, status 404 |

Then do one test edit on GitHub (section 6) and confirm it appears on the site.

## 6. How the client edits (for reference)

1. On GitHub open a content file, e.g. `src/content/pages/who-we-are.yaml`
   (pages), `src/content/posts/` (blog posts), `src/content/team/` (people),
   `src/content/settings/site.yaml` (menu, footer).
2. Click the ✏️ pencil, change the text, **Commit changes** to `main`.
3. The site updates in ~1–2 minutes (GitHub → Actions shows progress).

A broken edit (e.g. bad YAML) fails the build, nothing is uploaded, and the
live site keeps the last good version. The failed run shows a red ✗ in Actions.

Full content-editing reference: `CLAUDE.md` and `README.md`.

## 7. Build locally (optional)

```bash
npm ci
npm run build       # output in dist/
npm run preview     # http://localhost:4321
npm run dev         # local editor (Keystatic) at http://localhost:4321/keystatic/
```

## Files you can ignore

| File | Why |
|---|---|
| `vercel.json` | Only used by Vercel hosting; harmless on your server |
| `public/_redirects` | Read by Netlify/Cloudflare; nginx uses `deploy/nginx.conf` instead |
| `.github/workflows/claude.yml` | Optional "@claude" editing in issues. Needs an `ANTHROPIC_API_KEY` secret + the Claude GitHub App; without them it only fails when someone writes "@claude". Delete the file if not wanted |
| `scripts/` | One-time WordPress migration tools; not used for deploys |
