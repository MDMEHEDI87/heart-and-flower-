# Floral Heart — Real-Time Procedural WebGL2 Experience

A pure browser-based, GPU-accelerated recreation of the generative `flowers_grew.py` anatomical floral heart animation. Every petal, stamen, golden anther, coronary artery, and particle is procedurally generated and rendered in real time with WebGL2, ES Modules, and custom GLSL shaders—no pre-rendered videos, no images, no backend server, and no external CDN dependencies.

## Features

- **Exact Anatomical Heart SDF**: Ported from `flowers_grew.py` (`outer` / `inner` chambers, aortic arch, pulmonary trunk, vena cava, side pulmonary veins) meshed via pure-JavaScript Surface Nets.
- **Instanced Spider-Lily Clusters**: Thousands of Poisson-disc-spaced floral clusters covering the heart silhouette in velvety crimson ventricles, royal purple/orchid upper vessels and atria, indigo aortic collar, and a golden-amber coronary seam.
- **Hero Electric-Blue Crown Flower**: 3 concentric rings of 36 high-resolution ruffled petals (108 petals) with iridescent silk micro-ribbing shaders, towering electric-blue filaments, and glowing T-shaped golden anthers.
- **One-Shot Non-Looping Journey**:
  1. Complete glowing anatomical floral heart breathing at 60 BPM (`lub-dub`)
  2. Approach and extreme macro close-up of the electric-blue crown
  3. Plunge into the crimson-lined aortic tunnel
  4. Settles inside the dark heart chamber where the luminous electric-blue heart-flower continues breathing softly (no loop or jump)
  5. A minimal glowing button fades in beneath the flower to zoom and crossfade seamlessly into your second page link (configured in `config.js`)
- **HDR Multi-Pass Bloom**: Quarter-res tight + wide separable Gaussian bloom with filmic tone mapping, radial vignette, and subtle anti-banding grain.
- **Responsive & Adaptive**: Dynamically scales pixel ratio to maintain smooth 30–60 FPS on desktop and mobile. Double-click or press `F` for fullscreen. Drag gently to inspect; releases ease smoothly back onto the cinematic camera path.

## Project Structure

```text
.
├── index.html
├── style.css
├── main.js
├── modules/
│   ├── math.js            # PRNG, vectors, matrices, PCHIP splines, SDF primitives
│   ├── heartGeometry.js   # Anatomical SDF, Surface Nets core, Poisson planting, coronary vessels
│   ├── flowerMeshes.js    # Spider-lily clusters, hero blue crown, stamens, particles
│   ├── timeline.js        # 10-second loop camera path, heartbeat, breath, bloom wave
│   └── renderer.js        # Multi-pass HDR WebGL2 engine + dual-level bloom
└── shaders/
    ├── fullscreen.vert.glsl
    ├── backdrop.frag.glsl
    ├── core.vert.glsl / core.frag.glsl
    ├── lily.vert.glsl / lily.frag.glsl
    ├── crown.vert.glsl / crown.frag.glsl
    ├── stamen.vert.glsl / stamen.frag.glsl
    ├── anther.vert.glsl / anther.frag.glsl
    ├── surface_stamen.vert.glsl / surface_stamen.frag.glsl
    ├── vessel.vert.glsl / vessel.frag.glsl
    ├── particle.vert.glsl / particle.frag.glsl
    ├── bloom_extract.frag.glsl
    ├── bloom_blur.frag.glsl
    └── composite.frag.glsl
```

## Run Locally

Because ES modules and shader `fetch()` requests require an HTTP origin, start any lightweight static server in this directory:

```bash
# Python 3
python3 -m http.server 8000

# or Node.js
npx serve .
```

Then open `http://localhost:8000`.

## Deploy to GitHub Pages

1. Create a new public GitHub repository (e.g., `floral-heart`).
2. Copy the contents of this directory (`index.html`, `style.css`, `main.js`, `modules/`, `shaders/`, `README.md`) to the root of your repository.
3. Commit and push to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Add Floral Heart WebGL2 experience"
   git branch -M main
   git remote add origin https://github.com/<your-username>/floral-heart.git
   git push -u origin main
   ```
4. In GitHub, go to **Settings → Pages**.
5. Under **Build and deployment**, select **Deploy from a branch**, choose **`main`** and **`/ (root)`**, and click **Save**.
6. Wait ~1 minute—your live animation will be available at `https://<your-username>.github.io/floral-heart/`.
