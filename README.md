# FibroScape Frontend

Nuxt 3 web interface for **FibroScape**, BRIC-NIBMG's interactive single-cell Cancer-Associated Fibroblast (CAF) atlas for head and neck cancers, served under `/fibroscape/`.

## Tech Stack

- **Framework**: Nuxt 3.17 (`ssr: true`), Vue 3.5, Pinia 3, VueUse
- **UI & Motion**: PrimeVue 4 (`@primeuix/themes` Aura), Tailwind CSS 4, `@nuxt/icon`, `nuxt-tour`, `motion-v`
- **Visualization**: `echarts` + `echarts-gl` (`nuxt-echarts`) for WebGL 2D (`scatterGL`) and 3D (`scatter3D`) embeddings, `fast-kde` for density estimation

## Pages

| Route | File | Purpose |
| :--- | :--- | :--- |
| `/fibroscape/` | `pages/index.vue` | Portal landing page and atlas overview |
| `/fibroscape/gene_expression` | `pages/gene_expression.vue` | Single-gene expression visualization across CAF subtypes and studies |
| `/fibroscape/dual_gene_expression` | `pages/dual_gene_expression.vue` | Side-by-side comparison of two genes across covariates |
| `/fibroscape/gene_coexpression` | `pages/gene_coexpression.vue` | Two-gene co-expression overlay and filtering |
| `/fibroscape/spatial_localization` | `pages/spatial_localization.vue` | Spatial transcriptomics H&E slides (`s1.webp`–`s12.webp`) with CAF subtype and pathologist/Arora et al. niche overlays |
| `/fibroscape/health` | `server/routes/health.get.ts` | Zero-SSR Nitro health endpoint returning `{"status":"ok","service":"frontend"}` |

## Project Structure

```text
frontend/
├── api/
│   └── geneAPI.js                  # $fetch client reading runtimeConfig.public.API_BASE_URL
├── stores/
│   ├── embeddings.js               # Non-reactive Map cache + request deduplication for embeddings/expression
│   ├── generalData.js
│   └── heatmapStore.js
├── components/
│   ├── InteractiveGraph/           # Controls (Toolbar, GeneSearch, FilterControls) + Viewer
│   ├── plots/                      # ECharts/ECharts-GL plot components (UMAP2D, UMAP3D, etc.)
│   └── Footer.vue
├── pages/                          # Nuxt file-based routes
├── server/routes/                  # Nitro server endpoints (/fibroscape/health)
├── public/media/                   # Static frontend media (e.g. tutorial_poster.jpg)
├── nuxt.config.ts                  # baseURL (/fibroscape/), API_BASE_URL, nuxt-echarts & PrimeVue config
├── package.json
├── bun.lock
└── Dockerfile                      # Bun 1.2 build stage -> Node 22 runtime on port 3002
```

## Architecture & Invariants

- **Runtime API base URL**: `api/geneAPI.js` reads `useRuntimeConfig().public.API_BASE_URL` (default `/fibroscape/api`). Do not hardcode LAN/host IPs.
- **Large array performance**: `stores/embeddings.js` keeps ~100k-cell embedding rows outside Vue's deep reactivity (`Map` + `shallowRef` + `dataVersion` counter). Never add deep watchers over `scatterData` or spread 100k+ items into `Math.min(...arr)`.
- **CSP requirement for WebGL plots**: `echarts-gl` (`claygl`) uses `new Function(...)` inside `ViewGL` framebuffer sizing, so reverse-proxy CSP `script-src` headers must include `'unsafe-eval'`.
- **Spatial media routing**: Tissue slide images (`/fibroscape/media/s1.webp`–`s12.webp`) are served by internal Nginx from `../backend/spatial_images/`, while static frontend assets come from `public/`.

## Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `3002` | Dev/preview server port |
| `NUXT_APP_BASE_URL` | `/fibroscape/` | App base path |
| `NUXT_PUBLIC_API_BASE_URL` | `/fibroscape/api` | Backend API base URL (set to `http://127.0.0.1:8002/fibroscape/api` for standalone local dev) |

## Local Development & Build

```bash
# Install dependencies
bun install --frozen-lockfile

# Start dev server (with backend running on 127.0.0.1:8002)
PORT=3002 NUXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8002/fibroscape/api bun run dev

# Production build & preview
bun run build
bun run preview
```
