import { defineStore } from 'pinia'
import { useGeneAPI } from '@/api/geneAPI'

// Shared, session-wide cache for embedding and expression data.
//
// Why this exists: every InteractiveGraph instance used to download all four
// embedding tables itself, so the co-expression page (3 graphs) fetched 12
// full-table JSON dumps per page load. This store fetches each embedding once,
// lazily (only when a view first needs it), deduplicates concurrent requests,
// and keeps the big arrays OUT of Vue's deep reactivity system - plain Maps and
// plain arrays. Components expose them through `shallowRef` and signal updates
// with a version counter instead of deep watchers.
//
// Row layouts produced here (indices matter to the plot components):
//   2D: [x, y, cell_id, source, cluster, expr]     expr at index 5
//   3D: [x, y, z, cell_id, source, cluster, expr]  expr at index 6

export const useEmbeddingsStore = defineStore('EmbeddingsStore', () => {
	// key 'umap-2' -> { rows, cellTypes, nCells }
	const embeddings = new Map()
	// key 'GENE|umap-2' -> aligned expression array (values[i] for rows[i])
	const expressionVectors = new Map()
	// key -> in-flight promise, so N graphs asking together trigger one fetch
	const pending = new Map()

	const exprIndexFor = (dim) => (dim === 3 ? 6 : 5)

	async function fetchEmbedding(kind, dim) {
		const key = `${kind}-${dim}`
		if (embeddings.has(key)) return embeddings.get(key)
		if (pending.has(key)) return pending.get(key)

		const promise = (async () => {
			const { getEmbedding } = useGeneAPI()
			const data = await getEmbedding(kind, dim)
			if (!data || !Array.isArray(data.cell_id) || data.cell_id.length === 0) {
				throw new Error(`Empty or invalid embedding payload for ${kind}-${dim}`)
			}

			const n = data.cell_id.length
			const rows = new Array(n)
			const hasZ = dim === 3
			for (let i = 0; i < n; i++) {
				rows[i] = hasZ
					? [data.x[i], data.y[i], data.z[i], data.cell_id[i], data.source[i], data.cluster[i], 0]
					: [data.x[i], data.y[i], data.cell_id[i], data.source[i], data.cluster[i], 0]
			}

			const entry = { rows, cellTypes: data.cell_types || [], nCells: n }
			embeddings.set(key, entry)
			pending.delete(key)
			return entry
		})()

		pending.set(key, promise)
		return promise
	}

	async function getExpressionVector(gene, kind, dim) {
		const key = `${gene}|${kind}-${dim}`
		if (expressionVectors.has(key)) return expressionVectors.get(key)
		if (pending.has(key)) return pending.get(key)

		const promise = (async () => {
			const { getExpressionVector } = useGeneAPI()
			const data = await getExpressionVector(gene, kind, dim)
			const values = data && Array.isArray(data.values) ? data.values : []
			expressionVectors.set(key, values)
			pending.delete(key)
			return values
		})()

		pending.set(key, promise)
		return promise
	}

	async function getLineageVector(lineage, kind, dim) {
		const key = `lineage:${lineage}|${kind}-${dim}`
		if (expressionVectors.has(key)) return expressionVectors.get(key)
		if (pending.has(key)) return pending.get(key)

		const promise = (async () => {
			const { getLineageExpression } = useGeneAPI()
			const data = await getLineageExpression(lineage, kind, dim)
			const values = data && Array.isArray(data.values) ? data.values : []
			expressionVectors.set(key, values)
			pending.delete(key)
			return values
		})()

		pending.set(key, promise)
		return promise
	}

	function hasEmbedding(kind, dim) {
		return embeddings.has(`${kind}-${dim}`)
	}

	function getEmbeddingIfCached(kind, dim) {
		return embeddings.get(`${kind}-${dim}`)
	}

	return {
		fetchEmbedding,
		getExpressionVector,
		getLineageVector,
		hasEmbedding,
		getEmbeddingIfCached,
		exprIndexFor,
	}
})
