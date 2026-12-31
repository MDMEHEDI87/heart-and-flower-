# Floral Heart

Real-time procedural WebGL2 animation of an anatomical heart made of breathing spider lilies, glowing coronary vessels, and an electric-blue crown flower—ending smoothly inside the heart with a glowing button that transitions seamlessly to [`https://mdmehedi87.github.io/nur/`](https://mdmehedi87.github.io/nur/).

## Publish on GitHub Pages (1-Minute Setup)

### Option A — Push this whole repo directly (Recommended)
1. Push this repository to GitHub on the `main` branch.
2. Open your repo on GitHub → **Settings** → **Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. The included workflow (`.github/workflows/pages.yml`) automatically deploys `app/src/main/assets/web/`—your site goes live at `https://<your-username>.github.io/<repo-name>/` in ~1 minute.

### Option B — Upload only the static HTML files
1. Create a new GitHub repo and upload everything inside `app/src/main/assets/web/` (`index.html`, `style.css`, `main.js`, `config.js`, `.nojekyll`, `modules/`, `shaders/`) to the repository root.
2. Go to **Settings → Pages → Source: Deploy from a branch → `main` / `(root)` → Save**.

## Customize the Next Link or Button
Edit `app/src/main/assets/web/config.js`:
```js
export const APP_CONFIG = {
  nextPageUrl: 'https://mdmehedi87.github.io/nur/',
  buttonLabel: 'Open Next',
  introSeconds: 8.5,
  buttonRevealAt: 0.86,
  transitionMs: 920,
};
```
