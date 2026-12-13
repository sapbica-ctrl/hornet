# HORNET — download site

**Live (3D core experience is the main site):** <https://sapbica-ctrl.github.io/hornet/>  
**Classic landing:** <https://sapbica-ctrl.github.io/hornet/classic/>  
**Installers:** <https://github.com/sapbica-ctrl/hornet/releases>

The root page is the full Three.js "HORNET CORE" experience: a living amber
core, scroll-driven panels, manifesto, and download CTAs. The older flat
landing page is kept at `classic/`, and `/3d/` redirects to the root so old
links still work.

No framework, no bundler. The root is `index.html` + `styles.css` + `app.js`
plus `vendor/` (Three.js), and the classic landing lives under `classic/`.

## Preview

From the repository root:

```powershell
python -m http.server 8080 --directory hornet-site
```

Then open <http://localhost:8080>. The 3D experience lives at
<http://localhost:8080/3d/>.

## 3D experience (`3d/`)

A scroll-driven Three.js scene: a faceted amber-glass core with rings,
orbiting shards, dust, contact shadows, and a warm studio environment.
Scrolling moves the core and camera between editorial panels; dragging
spins the core. A giant outlined wordmark sits behind the scene.

- Procedural geometry only — no models, no textures to download.
- `vendor/three.module.js` and `vendor/RoomEnvironment.js` are vendored
  locally, so the page works offline after the fonts fail gracefully.
- Falls back to a CSS core when WebGL is unavailable, and respects
  `prefers-reduced-motion`.
- The loader has a JS-free failsafe so it can never trap the page.

> Use HTTP rather than opening `index.html` directly: the download panel probes
> the files with `HEAD` requests, which `file://` does not support.

## Produce the real installers

The site links to:

```
downloads/HORNET-Core-1.0.0-setup.exe
downloads/HORNET-Core-1.0.0-portable.exe
downloads/SHA256SUMS.txt
```

Build them from the Electron project:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\build-downloads.ps1
```

The script runs `electron-builder --win nsis portable`, copies the artifacts
into `downloads/`, and writes `SHA256SUMS.txt` and `VERSION.txt`.

It also writes `downloads/latest.json`, the manifest the desktop app reads to
auto-update. Set the public download folder before building so the URL in the
manifest is correct:

```powershell
$env:HORNET_DOWNLOAD_BASE_URL = 'https://your-host.example/downloads'
$env:HORNET_UPDATE_NOTES = 'Fixed focus restore and improved updater.'
powershell -NoProfile -ExecutionPolicy Bypass -File .\build-downloads.ps1
```

Until the files exist, the download panel honestly shows **BUILD NOT FOUND**
and a toast explains how to generate them — it never pretends to download a
missing file.

## Cloud app updates

The desktop app ships with a small updater. On launch (after 8 seconds) and
every six hours it fetches a JSON manifest, compares versions, and—when a
newer build exists—offers to download the installer. The download is verified
against the manifest's SHA-256 before it can run.

The manifest source is resolved in this order:

1. `HORNET_UPDATE_URL` environment variable.
2. `update.json` in the app's user data folder:
   `%APPDATA%\HORNET Core\update.json` with `{ "url": "https://…/latest.json" }`.
3. Development only: `http://127.0.0.1:8080/downloads/latest.json`.
4. Nothing configured in a packaged build → the updater reports **disabled**.

`build-downloads.ps1` produces the manifest:

```json
{
  "version": "1.0.1",
  "notes": "What changed in this build.",
  "released": "2026-12-12T10:00:00Z",
  "url": "https://your-host.example/downloads/HORNET-Core-1.0.1-setup.exe",
  "file": "HORNET-Core-1.0.1-setup.exe",
  "size": 178837426,
  "sha256": "52598e4f…"
}
```

Rules the updater enforces:

- HTTPS only, except `localhost` / `127.0.0.1` for local testing.
- `sha256` is mandatory; a mismatch aborts the download.
- The manifest must be under 256 KB and the installer under 1.5 GB.
- A flat manifest or a `platforms.win32` object both work.
- Relative `url` values resolve against the manifest URL.
- Installing is always a user action; the app launches the NSIS installer
  silently (`/S`) and then exits.

To test the pipeline locally without installing anything:

```powershell
$env:HORNET_UPDATE_URL = 'http://127.0.0.1:8080/downloads/latest.json'
$env:HORNET_UPDATE_DRY_RUN = '1'
npm start
```

Open **UPDATE** in the title bar, press **CHECK**, then **DOWNLOAD**. With the
dry run enabled the installer is verified and **INSTALL** reports success
without launching it.

## Deploying

This copy is published with **GitHub Pages** (repo
`sapbica-ctrl/hornet`, branch `main`, root folder), and the large installers
live as **GitHub Release** assets:

```
https://github.com/sapbica-ctrl/hornet/releases/download/v1.0.0/HORNET-Core-1.0.0-setup.exe
https://github.com/sapbica-ctrl/hornet/releases/download/v1.0.0/HORNET-Core-1.0.0-portable.exe
```

That split is deliberate: GitHub Pages and Netlify/Cloudflare reject very
large single files, while GitHub Releases allow up to 2 GB per asset.

To publish an update:

1. Bump `version` in the Electron `package.json` and rebuild the installers.
2. Create a release tagged `v<version>` and upload the two `.exe` files plus
   `SHA256SUMS.txt`.
3. Point the download links in `index.html` and the `url` in
   `downloads/latest.json` at the new release tag.
4. Commit and push `hornet-site/` to the `main` branch; Pages redeploys
   automatically.

The folder is otherwise fully static and can also be uploaded to any static
host (Netlify, Cloudflare Pages, S3, nginx). Keep `downloads/` alongside
`index.html`.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure and copy |
| `styles.css` | Full design system, responsive layout, animations |
| `app.js` | ASCII orb, terminal demo, reveal/counters, tilt, download detection |
| `build-downloads.ps1` | Builds and publishes the installers into `downloads/` |
| `downloads/` | Created by the build script; includes `latest.json` for app updates |
| `3d/` | Three.js experience: `index.html`, `styles.css`, `app.js`, `vendor/` |

## Design notes

- Amber-on-black palette matches HORNET's in-app HUD (`#ffb800`).
- The hero core is a live ASCII sphere rendered on canvas with hand-rolled
  rotation and lighting — no 3D library, no image assets.
- Every animation is disabled under `prefers-reduced-motion`.
- The page works offline; Google Fonts are progressive enhancement only.
