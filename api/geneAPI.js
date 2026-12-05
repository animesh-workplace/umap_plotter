// API client for the Fibroscape FastAPI backend.
//
// Uses the global `$fetch` (ofetch, bundled with Nuxt 3) instead of `useFetch`:
// these calls happen inside Pinia store actions and event handlers, where
// `useFetch` has no component context, and the embeddings store does its own
// request deduplication. `$fetch` rejects on non-2xx responses, so callers can
// rely on try/catch.
//
// Endpoints (see backend main.py):
//   GET /embeddings/?kind=umap|tsne&dim=2|3        columnar embedding, cached
//   GET /expression/?gene_name=..&kind=..&dim=..   expression aligned to the embedding's cell order
//   GET /plotdata/?kind=..&dim=..&gene=..          embedding + expression in one response
//   GET /lineage/single-expr/?lineage=..&kind=..&dim=..
//   GET /genes/autocomplete?gene=..
//   GET /umap/2d/celltype
//   GET /spatial/position/?sample_name=..
//   GET /spatial/expression/?sample_name=..

function getBaseUrl() {
	try {
		const config = useRuntimeConfig()
		const configured = config?.public?.API_BASE_URL
		if (configured) return configured.replace(/\/+$/, '')
	} catch {
		// Fallback when invoked outside a Nuxt composable context
	}
	return '/fibroscape/api'
}

export function useGeneAPI() {
	const BASEURL = getBaseUrl()
	const getEmbedding = async (kind, dim) => {
		return await $fetch(`${BASEURL}/embeddings/`, { method: 'GET', query: { kind, dim } })
	}

	const getExpressionVector = async (gene, kind, dim) => {
		return await $fetch(`${BASEURL}/expression/`, { method: 'GET', query: { gene_name: gene, kind, dim } })
	}

	const getPlotData = async (kind, dim, gene) => {
		return await $fetch(`${BASEURL}/plotdata/`, { method: 'GET', query: { kind, dim, gene } })
	}

	const getLineageExpression = async (lineage, kind, dim) => {
		return await $fetch(`${BASEURL}/lineage/single-expr/`, { method: 'GET', query: { lineage, kind, dim } })
	}

	const getGeneAutocomplete = async (gene) => {
		return await $fetch(`${BASEURL}/genes/autocomplete`, { method: 'GET', query: { gene } })
	}

	const get2DUmapCellType = async () => {
		return await $fetch(`${BASEURL}/umap/2d/celltype`, { method: 'GET' })
	}

	const getSpatialExpression = async (sample) => {
		return await $fetch(`${BASEURL}/spatial/expression/`, { method: 'GET', query: { sample_name: sample } })
	}

	const getSpatialPosition = async (sample) => {
		return await $fetch(`${BASEURL}/spatial/position/`, { method: 'GET', query: { sample_name: sample } })
	}

	return {
		getEmbedding,
		getExpressionVector,
		getPlotData,
		getLineageExpression,
		getGeneAutocomplete,
		get2DUmapCellType,
		getSpatialPosition,
		getSpatialExpression,
	}
}
