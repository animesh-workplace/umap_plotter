<template>
	<div ref="rootEl" class="landing lg:-mt-[5rem]">
		<!-- Liquid background: drifting pastel gradients (transform-only animation) -->
		<div class="liquid" aria-hidden="true">
			<div class="blob blob-1"></div>
			<div class="blob blob-2"></div>
			<div class="blob blob-3"></div>
			<div class="blob blob-4"></div>
			<div class="grain"></div>
		</div>

		<!-- Cursor spotlight: sits under the panes, so the light bleeds through
		     the frosted glass instead of painting over the content -->
		<div class="spotlight" aria-hidden="true"></div>

		<!-- ============================== HERO (full width) ================== -->
		<section class="hero">
			<div class="hero-grid">
				<!-- Headline pane -->
				<div class="pane pane-hero" data-glow data-reveal>
					<div class="eyebrow">
						<span class="eyebrow-dot"></span>
						Single-cell CAF atlas
					</div>
					<h1 class="display">
						The fibroblast landscape of the tumor microenvironment, <em>mapped</em>.
					</h1>
					<p class="lede">
						Fibroscape resolves nine CAF states across six studies and twelve spatial samples.
						Compare genes side by side, overlay co-expression, and localize expression back in
						tissue &mdash; interactively, in your browser.
					</p>
					<div class="cta-row">
						<NuxtLink to="/gene_expression" class="btn-primary">
							Explore the atlas
							<Icon name="solar:arrow-right-up-line-duotone" class="btn-icon" />
						</NuxtLink>
						<button class="btn-ghost" type="button" @click="watchTour">
							<Icon name="solar:play-circle-line-duotone" class="btn-icon" />
							Watch the tour
						</button>
					</div>
				</div>

				<!-- Live preview pane: the real UMAP embedding from the shared store -->
				<div class="pane pane-preview" data-glow data-reveal>
					<div class="pane-kicker">Live preview &middot; UMAP 2D</div>

					<div v-if="previewState === 'ready'" class="scatter-frame">
						<div class="scatter-parallax-wrap">
							<canvas ref="canvasEl" class="scatter-canvas"></canvas>
						</div>
						<div class="legend">
							<span v-for="c in legend" :key="c.name" class="legend-chip">
								<span class="legend-dot" :style="{ background: c.color }"></span>
								{{ c.pill }}
							</span>
						</div>
					</div>

					<div v-else-if="previewState === 'loading'" class="scatter-frame">
						<div class="preview-loading">
							<span class="preview-spinner"></span>
							fetching the live embedding&hellip;
						</div>
					</div>

					<div v-else class="scatter-frame">
						<div class="preview-error">
							Live preview unavailable &mdash;
							<NuxtLink to="/gene_expression" class="preview-link">open the atlas</NuxtLink>
							to explore.
						</div>
					</div>
				</div>

				<!-- Stats strip -->
				<div class="pane pane-stats" data-glow data-reveal>
					<div v-for="s in stats" :key="s.label" class="stat">
						<div class="stat-value display">{{ s.value }}</div>
						<div class="stat-label">{{ s.label }}</div>
					</div>
				</div>
			</div>
		</section>

		<!-- ============================ MODULES (navbar width) =============== -->
		<section class="section">
			<div class="section-head" data-reveal>
				<div class="kicker">Modules</div>
				<h2 class="display section-title">Four ways into the atlas</h2>
			</div>
			<div class="module-grid">
				<NuxtLink
					v-for="m in modules"
					:key="m.title"
					:to="m.to"
					class="pane module"
					data-glow
					data-reveal
				>
					<Icon :name="m.icon" class="module-icon" />
					<h3 class="module-title">{{ m.title }}</h3>
					<p class="module-line">{{ m.line }}</p>
					<span class="module-open">
						Open
						<Icon name="solar:arrow-right-up-line-duotone" class="open-icon" />
					</span>
				</NuxtLink>
			</div>

			<!-- Tour pane: full row, wide 16:9 video beside the copy -->
			<div ref="tutorialEl" class="pane pane-tutorial" data-glow data-reveal>
				<div class="tutorial-copy">
					<div class="kicker">Tour</div>
					<h3 class="display pane-title">See it in motion</h3>
					<p class="pane-line">
						A two-minute walkthrough of the embeddings, gene search, filtering, and the
						spatial views &mdash; everything the atlas can do, in order.
					</p>
					<button v-if="!videoPlaying" class="btn-primary tutorial-btn" type="button" @click="startVideo">
						<Icon name="solar:play-circle-line-duotone" class="btn-icon" />
						Play the tour
					</button>
				</div>
				<figure class="tutorial-media">
					<img v-if="!videoPlaying" :src="tutorialPoster" alt="Fibroscape interface tour" />
					<video
						v-else
						ref="videoEl"
						class="tutorial-video"
						:src="tutorialVideo"
						:poster="tutorialPoster"
						controls
						autoplay
						playsinline
					></video>
				</figure>
			</div>
		</section>

		<!-- ============================== CTA ================================ -->
		<section class="section section-cta">
			<div class="pane pane-cta" data-glow data-reveal>
				<h2 class="display cta-title">Start mapping.</h2>
				<p class="pane-line cta-line">
					Every view runs client-side against precomputed embeddings &mdash; no account, no setup.
				</p>
				<NuxtLink to="/gene_expression" class="btn-primary">
					Open the atlas
					<Icon name="solar:arrow-right-up-line-duotone" class="btn-icon" />
				</NuxtLink>
			</div>
		</section>
	</div>
</template>

<script setup>
import tutorialVideo from '~/assets/video/tutorial.mp4'
import { useEmbeddingsStore } from '@/stores/embeddings'

// ---- real live preview -----------------------------------------------------
// Draws the actual UMAP 2D embedding (shared in-session store - the same
// download the graph pages reuse) onto a canvas, colored by CAF cluster.
const CLUSTER_PILLS = {
	'CAF-1': 'quiCAF',
	'CAF-2': 'apCAF',
	'CAF-3': 'actCAF',
	'CAF-4': 'periCAF',
	'CAF-5': 'meCAF',
	'CAF-6': 'vsmCAF',
	'CAF-7': 'infCAF',
	'CAF-8': 'msCAF',
	'CAF-9': 'pCAF',
}
const CLUSTER_COLORS = [
	'#0ea5e9', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444',
	'#06b6d4', '#a855f7', '#f97316', '#14b8a6',
]

const store = useEmbeddingsStore()
const previewState = ref('loading')
const canvasEl = ref(null)
const legend = ref([])
let previewRows = null
let clusterColorMap = new Map()

const drawPreview = () => {
	const canvas = canvasEl.value
	if (!canvas || !previewRows) return
	const dpr = Math.min(window.devicePixelRatio || 1, 2)
	const w = canvas.clientWidth
	const h = canvas.clientHeight
	if (!w || !h) return
	canvas.width = Math.round(w * dpr)
	canvas.height = Math.round(h * dpr)
	const ctx = canvas.getContext('2d')
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
	ctx.clearRect(0, 0, w, h)

	let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
	for (let i = 0; i < previewRows.length; i++) {
		const x = previewRows[i][0], y = previewRows[i][1]
		if (x < minX) minX = x
		if (x > maxX) maxX = x
		if (y < minY) minY = y
		if (y > maxY) maxY = y
	}
	const pad = 10
	const s = Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxY - minY))
	const ox = (w - (maxX - minX) * s) / 2
	const oy = (h - (maxY - minY) * s) / 2
	const n = previewRows.length
	const size = n > 80000 ? 1.1 : n > 25000 ? 1.6 : 2.2
	ctx.globalAlpha = 0.7
	for (let i = 0; i < n; i++) {
		ctx.fillStyle = clusterColorMap.get(previewRows[i][4]) || '#94a3b8'
		ctx.fillRect(ox + (previewRows[i][0] - minX) * s, oy + (previewRows[i][1] - minY) * s, size, size)
	}
	ctx.globalAlpha = 1
}

const loadPreview = async () => {
	try {
		const entry = await store.fetchEmbedding('umap', 2)
		previewRows = entry.rows
		const clusters = [...new Set(entry.rows.map((r) => r[4]))].sort()
		clusterColorMap = new Map(clusters.map((name, i) => [name, CLUSTER_COLORS[i % CLUSTER_COLORS.length]]))
		legend.value = clusters.map((name) => ({ name, pill: CLUSTER_PILLS[name] || name, color: clusterColorMap.get(name) }))
		// Flip state first so the canvas (v-if) mounts, then draw on the real element
		previewState.value = 'ready'
		await nextTick()
		drawPreview()
	} catch {
		previewState.value = 'error'
	}
}

// ---- tour video --------------------------------------------------------------
const tutorialPoster = '/fibroscape/media/tutorial_poster.jpg'
const videoPlaying = ref(false)
const tutorialEl = ref(null)
const videoEl = ref(null)
// Called from a user gesture (button click), so play() with sound is allowed;
// if the browser still blocks it, the controls are right there.
const startVideo = () => {
	videoPlaying.value = true
	nextTick(() => videoEl.value?.play().catch(() => {}))
}
const watchTour = () => {
	startVideo()
	nextTick(() => {
		tutorialEl.value?.scrollIntoView({
			behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
			block: 'center',
		})
	})
}

const stats = [
	{ value: '6', label: 'Studies' },
	{ value: '9', label: 'CAF subtypes' },
	{ value: '12', label: 'Spatial samples' },
	{ value: '2D+3D', label: 'Embedding views' },
]

const modules = [
	{
		title: 'Gene Expression',
		line: 'Color any embedding by a gene and filter by study or CAF subtype.',
		icon: 'solar:dna-line-duotone',
		to: '/gene_expression',
	},
	{
		title: 'Dual Gene Expression',
		line: 'Compare two genes side by side under identical filters and view settings.',
		icon: 'solar:transfer-horizontal-line-duotone',
		to: '/dual_gene_expression',
	},
	{
		title: 'Gene Co-expression',
		line: 'Map where two genes coincide, cell by cell, with heatmap-gated filtering.',
		icon: 'solar:branching-paths-up-line-duotone',
		to: '/gene_coexpression',
	},
	{
		title: 'Spatial Localization',
		line: 'Anchor expression back to tissue with per-sample spatial maps.',
		icon: 'solar:layers-minimalistic-line-duotone',
		to: '/spatial_localization',
	},
]

const rootEl = ref(null)
useReveal()

// ---- cursor glow ---------------------------------------------------------
// One passive pointermove listener drives every glowing pane: the root gets
// --mx/--my (cursor position inside the page), each pane gets a one-time
// --tx/--ty offset, and the panes' CSS derives their local glow position with
// calc(). No per-tile listeners, no Vue reactivity in the hot path.
let rafId = null
let lastEvent = null
let reducedMotion = false

const measureTiles = () => {
	const root = rootEl.value
	if (!root) return
	const rr = root.getBoundingClientRect()
	root.querySelectorAll('[data-glow]').forEach((el) => {
		const r = el.getBoundingClientRect()
		el.style.setProperty('--tx', `${r.left - rr.left}px`)
		el.style.setProperty('--ty', `${r.top - rr.top}px`)
	})
}

const applyGlow = () => {
	rafId = null
	const root = rootEl.value
	if (!root || !lastEvent) return
	const r = root.getBoundingClientRect()
	const mx = lastEvent.clientX - r.left
	const my = lastEvent.clientY - r.top
	root.style.setProperty('--mx', `${mx}px`)
	root.style.setProperty('--my', `${my}px`)
	// Gentle parallax on the live preview
	root.style.setProperty('--px', `${((mx / r.width - 0.5) * 10).toFixed(1)}px`)
	root.style.setProperty('--py', `${((my / r.height - 0.5) * 10).toFixed(1)}px`)
}

const onMove = (e) => {
	lastEvent = e
	if (rafId === null) rafId = requestAnimationFrame(applyGlow)
}

const onResize = () => {
	measureTiles()
	if (lastEvent) applyGlow()
	if (previewState.value === 'ready') drawPreview()
}

onMounted(() => {
	reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
	measureTiles()
	window.addEventListener('resize', onResize, { passive: true })
	if (!reducedMotion) window.addEventListener('pointermove', onMove, { passive: true })
	loadPreview()
})

onUnmounted(() => {
	window.removeEventListener('resize', onResize)
	window.removeEventListener('pointermove', onMove)
	if (rafId !== null) cancelAnimationFrame(rafId)
})

watch(videoPlaying, () => nextTick(measureTiles))
</script>

<style scoped>
.landing {
	--mx: -600px;
	--my: -600px;
	--px: 0px;
	--py: 0px;
	position: relative;
	isolation: isolate;
	overflow: hidden;
	background:
		radial-gradient(110% 80% at 75% -10%, #eef4fb 0%, transparent 55%),
		linear-gradient(180deg, #f7f9fc 0%, #eef2f8 55%, #f6f8fb 100%);
	color: #334155;
	font-family: 'Poppins', ui-sans-serif, system-ui, sans-serif;
	padding-bottom: 4rem;
}

.display {
	font-family: 'Lexend Deca', 'Poppins', ui-sans-serif, sans-serif;
	letter-spacing: -0.02em;
}

/* ---- liquid background ------------------------------------------------- */

.liquid {
	position: absolute;
	inset: 0;
	z-index: 0;
	overflow: hidden;
	pointer-events: none;
}

.blob {
	position: absolute;
	border-radius: 50%;
	will-change: transform;
}

.blob-1 {
	width: 58vw;
	height: 58vw;
	left: -12vw;
	top: -18vw;
	background: radial-gradient(closest-side, rgba(14, 165, 233, 0.22), transparent 72%);
	animation: drift-a 38s ease-in-out infinite alternate;
}

.blob-2 {
	width: 46vw;
	height: 46vw;
	right: -14vw;
	top: -6vw;
	background: radial-gradient(closest-side, rgba(124, 58, 237, 0.14), transparent 72%);
	animation: drift-b 46s ease-in-out infinite alternate;
}

.blob-3 {
	width: 40vw;
	height: 40vw;
	left: 22vw;
	bottom: -18vw;
	background: radial-gradient(closest-side, rgba(20, 184, 166, 0.17), transparent 72%);
	animation: drift-c 52s ease-in-out infinite alternate;
}

.blob-4 {
	width: 22vw;
	height: 22vw;
	right: 16vw;
	bottom: -6vw;
	background: radial-gradient(closest-side, rgba(251, 146, 60, 0.11), transparent 72%);
	animation: drift-b 60s ease-in-out infinite alternate-reverse;
}

@keyframes drift-a {
	from { transform: translate3d(0, 0, 0) scale(1); }
	to { transform: translate3d(10vw, 7vh, 0) scale(1.18); }
}

@keyframes drift-b {
	from { transform: translate3d(0, 0, 0) scale(1.08); }
	to { transform: translate3d(-9vw, 9vh, 0) scale(0.94); }
}

@keyframes drift-c {
	from { transform: translate3d(-4vw, 0, 0) scale(0.96); }
	to { transform: translate3d(7vw, -6vh, 0) scale(1.14); }
}

.grain {
	position: absolute;
	inset: 0;
	opacity: 0.035;
	background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
	background-size: 160px 160px;
}

/* ---- cursor spotlight (under the panes: bleeds through the glass) ------ */

.spotlight {
	position: absolute;
	inset: 0;
	z-index: 1;
	pointer-events: none;
	background: radial-gradient(
		640px circle at var(--mx) var(--my),
		rgba(14, 165, 233, 0.11),
		rgba(14, 165, 233, 0.04) 42%,
		transparent 66%
	);
}

/* ---- glass panes -------------------------------------------------------- */

.pane {
	position: relative;
	z-index: 10;
	border-radius: 20px;
	background: rgba(255, 255, 255, 0.58);
	border: 1px solid rgba(255, 255, 255, 0.8);
	box-shadow:
		0 1px 2px rgba(15, 23, 42, 0.04),
		0 24px 50px -28px rgba(15, 23, 42, 0.25);
	backdrop-filter: blur(14px) saturate(150%);
	-webkit-backdrop-filter: blur(14px) saturate(150%);
	transition: background 0.35s ease;
}

/* Surface sheen following the cursor (local position derived from the
   shared --mx/--my minus this pane's measured --tx/--ty offset) */
.pane::after {
	content: '';
	position: absolute;
	inset: 0;
	border-radius: inherit;
	pointer-events: none;
	background: radial-gradient(
		320px circle at calc(var(--mx) - var(--tx, 0px)) calc(var(--my) - var(--ty, 0px)),
		rgba(14, 165, 233, 0.12),
		rgba(14, 165, 233, 0.04) 45%,
		transparent 65%
	);
}

/* Border beam: same local glow, masked to a 1px ring */
.pane::before {
	content: '';
	position: absolute;
	inset: 0;
	border-radius: inherit;
	padding: 1px;
	background: radial-gradient(
		260px circle at calc(var(--mx) - var(--tx, 0px)) calc(var(--my) - var(--ty, 0px)),
		rgba(2, 132, 199, 0.65),
		rgba(14, 165, 233, 0.18) 45%,
		rgba(15, 23, 42, 0.08) 70%
	);
	-webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
	-webkit-mask-composite: xor;
	mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
	mask-composite: exclude;
	pointer-events: none;
}

/* ---- hero (full width) --------------------------------------------------- */

.hero {
	position: relative;
	padding: 7.5rem 1.25rem 2.5rem;
}

@media (min-width: 1024px) {
	.hero {
		padding: 9.5rem 2rem 3.5rem;
	}
}

.hero-grid {
	position: relative;
	z-index: 10;
	display: grid;
	gap: 1rem;
	grid-template-columns: 1fr;
}

@media (min-width: 1024px) {
	.hero-grid {
		grid-template-columns: repeat(12, 1fr);
	}
	.pane-hero {
		grid-column: span 7;
	}
	.pane-preview {
		grid-column: span 5;
	}
	.pane-stats {
		grid-column: span 12;
	}
}

.pane-hero {
	padding: 2.5rem 2.25rem 2.75rem;
}

.eyebrow {
	display: inline-flex;
	align-items: center;
	gap: 0.55rem;
	font-size: 0.68rem;
	font-weight: 500;
	letter-spacing: 0.22em;
	text-transform: uppercase;
	color: #0891b2;
	margin-bottom: 1.4rem;
}

.eyebrow-dot {
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: #0891b2;
	box-shadow: 0 0 10px 2px rgba(14, 165, 233, 0.5);
}

h1.display {
	font-size: clamp(2.1rem, 4.6vw, 3.7rem);
	line-height: 1.08;
	font-weight: 600;
	color: #0f172a;
	margin: 0 0 1.25rem;
}

h1.display em {
	font-style: normal;
	color: #0891b2;
}

.lede {
	font-size: 1.02rem;
	line-height: 1.75;
	color: rgba(51, 65, 85, 0.85);
	max-width: 34rem;
	margin: 0 0 2rem;
}

.cta-row {
	display: flex;
	flex-wrap: wrap;
	gap: 0.8rem;
	align-items: center;
}

.btn-primary {
	display: inline-flex;
	align-items: center;
	gap: 0.45rem;
	padding: 0.78rem 1.5rem;
	border-radius: 999px;
	background: #0f172a;
	color: #f8fafc;
	font-weight: 600;
	font-size: 0.92rem;
	text-decoration: none;
	border: none;
	cursor: pointer;
	transition: transform 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
	box-shadow: 0 10px 26px -12px rgba(15, 23, 42, 0.5);
}

.btn-primary:hover {
	background: #1e293b;
	transform: translateY(-1px);
}

.btn-ghost {
	display: inline-flex;
	align-items: center;
	gap: 0.45rem;
	padding: 0.78rem 1.4rem;
	border-radius: 999px;
	border: 1px solid rgba(15, 23, 42, 0.14);
	background: rgba(255, 255, 255, 0.55);
	color: #334155;
	font-weight: 500;
	font-size: 0.92rem;
	cursor: pointer;
	backdrop-filter: blur(8px);
	transition: background 0.2s ease, border-color 0.2s ease;
}

.btn-ghost:hover {
	background: rgba(255, 255, 255, 0.85);
	border-color: rgba(15, 23, 42, 0.26);
}

.btn-icon {
	width: 18px;
	height: 18px;
}

/* live preview pane */

.pane-preview {
	padding: 1.5rem 1.5rem 1.2rem;
	display: flex;
	flex-direction: column;
}

.pane-kicker,
.kicker {
	font-size: 0.66rem;
	font-weight: 500;
	letter-spacing: 0.22em;
	text-transform: uppercase;
	color: #0891b2;
	margin-bottom: 0.9rem;
}

.scatter-frame {
	flex: 1;
	display: flex;
	flex-direction: column;
	min-height: 300px;
}

.scatter-parallax-wrap {
	flex: 1;
	transform: translate(var(--px), var(--py));
	transition: transform 0.25s ease-out;
	min-height: 0;
}

.scatter-canvas {
	display: block;
	width: 100%;
	height: 100%;
	min-height: 240px;
	border-radius: 12px;
	background:
		radial-gradient(90% 90% at 50% 40%, rgba(14, 165, 233, 0.06), transparent 70%),
		rgba(241, 245, 249, 0.6);
	border: 1px solid rgba(15, 23, 42, 0.05);
}

.legend {
	display: flex;
	flex-wrap: wrap;
	gap: 0.35rem 0.7rem;
	margin-top: 0.8rem;
	justify-content: center;
}

.legend-chip {
	display: inline-flex;
	align-items: center;
	gap: 0.3rem;
	font-size: 0.68rem;
	font-weight: 500;
	color: rgba(51, 65, 85, 0.75);
}

.legend-dot {
	width: 8px;
	height: 8px;
	border-radius: 50%;
}

.preview-loading,
.preview-error {
	flex: 1;
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 0.6rem;
	font-size: 0.85rem;
	color: rgba(51, 65, 85, 0.65);
	min-height: 240px;
}

.preview-spinner {
	width: 16px;
	height: 16px;
	border-radius: 50%;
	border: 2px solid rgba(14, 165, 233, 0.25);
	border-top-color: #0891b2;
	animation: spin 0.9s linear infinite;
}

@keyframes spin {
	to { transform: rotate(360deg); }
}

.preview-link {
	color: #0891b2;
	font-weight: 500;
	text-decoration: none;
}

.preview-link:hover {
	text-decoration: underline;
}

/* stats strip */

.pane-stats {
	display: grid;
	grid-template-columns: repeat(2, 1fr);
	gap: 1rem;
	padding: 1.4rem 1.6rem;
}

@media (min-width: 640px) {
	.pane-stats {
		grid-template-columns: repeat(4, 1fr);
	}
}

.stat {
	text-align: center;
	padding: 0.4rem 0;
}

.stat + .stat {
	border-left: 1px solid rgba(15, 23, 42, 0.08);
}

@media (max-width: 639px) {
	.stat:nth-child(3) {
		border-left: none;
	}
}

.stat-value {
	font-size: 1.7rem;
	font-weight: 600;
	color: #0f172a;
}

.stat-label {
	margin-top: 0.15rem;
	font-size: 0.72rem;
	letter-spacing: 0.14em;
	text-transform: uppercase;
	color: rgba(100, 116, 139, 0.85);
}

/* ---- modules section (navbar width: 1050px) ------------------------------- */

.section {
	position: relative;
	z-index: 10;
	max-width: 1050px;
	margin: 0 auto;
	padding: 3.5rem 1.25rem 0;
}

@media (min-width: 1024px) {
	.section {
		padding: 5rem 0 0;
	}
}

.section-head {
	margin-bottom: 1.6rem;
}

.section-title {
	font-size: clamp(1.5rem, 2.6vw, 2.1rem);
	font-weight: 600;
	color: #0f172a;
	margin: 0;
}

.module-grid {
	display: grid;
	gap: 1rem;
	grid-template-columns: 1fr;
}

@media (min-width: 640px) {
	.module-grid {
		grid-template-columns: repeat(2, 1fr);
	}
}

.module {
	display: block;
	padding: 1.6rem 1.5rem 1.4rem;
	text-decoration: none;
	color: inherit;
	transition: transform 0.25s ease, background 0.35s ease;
}

.module:hover {
	transform: translateY(-3px);
	background: rgba(255, 255, 255, 0.8);
}

.module-icon {
	width: 34px;
	height: 34px;
	color: #0891b2;
	margin-bottom: 1rem;
}

.module-title {
	font-family: 'Lexend Deca', 'Poppins', sans-serif;
	font-size: 1.02rem;
	font-weight: 600;
	color: #0f172a;
	margin: 0 0 0.5rem;
}

.module-line {
	font-size: 0.85rem;
	line-height: 1.65;
	color: rgba(51, 65, 85, 0.75);
	margin: 0 0 1.1rem;
}

.module-open {
	display: inline-flex;
	align-items: center;
	gap: 0.3rem;
	font-size: 0.8rem;
	font-weight: 500;
	color: #0891b2;
}

.open-icon {
	width: 15px;
	height: 15px;
	transition: transform 0.2s ease;
}

.module:hover .open-icon {
	transform: translate(2px, -2px);
}

/* ---- tour pane (full navbar width, wide video) ----------------------------- */

.pane-tutorial {
	margin-top: 1rem;
	padding: 1.8rem;
	display: grid;
	gap: 1.5rem;
	grid-template-columns: 1fr;
	align-items: center;
}

@media (min-width: 900px) {
	.pane-tutorial {
		grid-template-columns: 1fr 1.9fr;
	}
}

.pane-title {
	font-size: 1.35rem;
	font-weight: 600;
	color: #0f172a;
	margin: 0 0 0.5rem;
}

.pane-line {
	font-size: 0.88rem;
	line-height: 1.7;
	color: rgba(51, 65, 85, 0.75);
	margin: 0 0 1.2rem;
}

.tutorial-btn {
	margin-top: 0.2rem;
}

.tutorial-media {
	position: relative;
	margin: 0;
	border-radius: 14px;
	overflow: hidden;
	border: 1px solid rgba(15, 23, 42, 0.08);
	background: rgba(15, 23, 42, 0.03);
}

.tutorial-media img,
.tutorial-video {
	display: block;
	width: 100%;
	aspect-ratio: 16 / 9;
	object-fit: cover;
}

/* ---- CTA ------------------------------------------------------------------ */

.section-cta {
	padding-bottom: 1rem;
}

.pane-cta {
	padding: 3rem 2rem;
	text-align: center;
}

.cta-title {
	font-size: clamp(1.7rem, 3vw, 2.4rem);
	font-weight: 600;
	color: #0f172a;
	margin: 0 0 0.6rem;
}

.cta-line {
	max-width: 30rem;
	margin: 0 auto 1.6rem;
}

/* ---- reveal on scroll ------------------------------------------------------ */

[data-reveal] {
	opacity: 0;
	transform: translateY(18px);
	transition: opacity 0.7s ease, transform 0.7s ease;
}

[data-reveal].is-visible {
	opacity: 1;
	transform: none;
}

@media (prefers-reduced-motion: reduce) {
	.blob {
		animation: none;
	}
	[data-reveal] {
		opacity: 1;
		transform: none;
		transition: none;
	}
	.scatter-parallax-wrap {
		transform: none;
		transition: none;
	}
}
</style>
