# morleyae.com

Static website and searchable scenepack library for **@morley.ae**, hosted on GitHub Pages.

## Quick Commands

### Local preview
```bash
python3 -m http.server 4173 --bind 127.0.0.1
```
Open:
- Link Hub: `http://127.0.0.1:4173/`
- Scenepacks: `http://127.0.0.1:4173/scenepacks/`

### Adding or updating scenepacks
1. Optimize the `1:1` cover into `scenepacks/covers/<slug>.jpg` (`600×600` JPEG):
   ```bash
   sips -z 600 600 -s format jpeg -s formatOptions 80 "cover.jpg" --out "scenepacks/covers/<slug>.jpg"
   ```
2. Add or edit the entry in `scenepacks/data/packs.json` (or `scenepacks/data/featured.json`).
3. Regenerate the clean-URL pages & Open Graph previews:
   ```bash
   python3 scenepacks/build-pages.py
   ```
4. Commit and push to `main` to publish on `morleyae.com`.

### Deploying the download counter Worker
```bash
cd _workers/scenepacks-counter && npx wrangler deploy
```
