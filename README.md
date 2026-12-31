# Floral Heart

A standalone, zero-dependency, real-time WebGL2 animation of an anatomical heart made of breathing spider lilies, glowing coronary vessels, and an electric-blue crown flower. It plays smoothly once (no loop), settles inside the heart, and reveals a glowing button that zooms and crossfades seamlessly to [`https://mdmehedi87.github.io/nur/`](https://mdmehedi87.github.io/nur/).

## Ready for GitHub Pages

The root **`index.html`** is completely self-contained (HTML + CSS + all 21 GLSL shaders + all procedural geometry and WebGL2 rendering in one file—no `fetch()`, no external CDN, no build step).

- **Option 1 (Push whole repo):** Push to `main` and select **Settings → Pages → Source: `Deploy from a branch` (`main` / `(root)`)** *or* **`GitHub Actions`**—both work immediately.
- **Option 2 (Single file):** Upload just **`index.html`** and **`.nojekyll`** to any GitHub repository root and enable GitHub Pages.

The modular source code and Android wrapper remain organized inside `app/src/main/assets/web/` and `app/src/main/java/`.
