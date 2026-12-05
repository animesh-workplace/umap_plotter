<template>
	<div class="min-w-full">
		<InteractiveGraphControlsToolbar
			:noFilter="noFilter"
			:isLoading="isLoading"
			@filter-reset="resetFilter"
			:activate3DMode="activate3DMode"
			:selectedColorOption="selectedColorOption"
			:selectedFilterOption="selectedFilterOption"
			@update:activate3DMode="activate3DMode = $event"
			@visualization-changed="handleVisualizationChange"
			:selectedVisualizationType="selectedVisualizationType"
			@update:selectedColorOption="selectedColorOption = $event"
			@update:selectedFilterOption="selectedFilterOption = $event"
			@update:selectedVisualizationType="selectedVisualizationType = $event"
		/>
		<InteractiveGraphControlsGeneSearch
			v-model="selectedGene"
			:geneSearch="geneSearch"
			@gene-cleared="clearGeneSelection"
			@gene-selected="searchGeneExpression"
			:selectedColorOption="selectedColorOption"
		/>
		<InteractiveGraphControlsFilterControls
			:noFilter="noFilter"
			:clusters="clusters"
			:cellTypes="cellTypes"
			:lineageTypes="lineageTypes"
			@cluster-filtered="FilterCluster"
			@lineage-selected="SelectLineage"
			@cell-type-filtered="FilterCellType"
			:selectedColorOption="selectedColorOption"
			:selectedFilterOption="selectedFilterOption"
		/>
		<InteractiveGraphViewer
			ref="viewer"
			:isLoading="isLoading"
			:colorScheme="colorScheme"
			:dim="dim"
			:scatterData="displayRows"
			:dataVersion="dataVersion"
			:colorBy="selectedColorOption"
		/>
	</div>
</template>

<script setup>
import { useGeneAPI } from '@/api/geneAPI'
import { useEmbeddingsStore } from '@/stores/embeddings'

const props = defineProps({
	noFilter: { type: Boolean, default: false },
	geneSearch: { type: Boolean, default: true },
	colorScheme: { type: String, default: '#5470c6' },
})

const emit = defineEmits(['gene-fetched'])

// UI controls
const activate3DMode = ref(false)
const selectedColorOption = ref()
const selectedFilterOption = ref()
const selectedVisualizationType = ref('UMAP')

// Which embedding is active: umap|tsne x 2|3
const kind = computed(() => (selectedVisualizationType.value === 'UMAP' ? 'umap' : 'tsne'))
const dim = computed(() => (activate3DMode.value ? 3 : 2))

// Gene / lineage selection
const selectedGene = ref(null)
const activeLineage = ref(null)
const geneExpression = ref([])

// Loading + update signalling. Big row arrays live in shallowRefs (plain arrays,
// no per-row Vue proxies); after in-place edits we bump dataVersion so the plot
// refreshes without deep-watching ~100k rows.
const isLoading = ref(true)
const dataVersion = ref(0)

// Filter options
const clusters = ref([
	{ name: 'CAF-1', index: 0, active: true, pill_name: 'quiCAF' },
	{ name: 'CAF-2', index: 1, active: true, pill_name: 'apCAF' },
	{ name: 'CAF-3', index: 2, active: true, pill_name: 'actCAF' },
	{ name: 'CAF-4', index: 3, active: true, pill_name: 'periCAF' },
	{ name: 'CAF-5', index: 4, active: true, pill_name: 'meCAF' },
	{ name: 'CAF-6', index: 5, active: true, pill_name: 'vsmCAF' },
	{ name: 'CAF-7', index: 6, active: true, pill_name: 'infCAF' },
	{ name: 'CAF-8', index: 7, active: true, pill_name: 'msCAF' },
	{ name: 'CAF-9', index: 8, active: true, pill_name: 'pCAF' },
])
const cellTypes = ref([])
const lineageTypes = ref([
	{ name: 'Lineage 1', index: 0, active: false },
	{ name: 'Lineage 2', index: 1, active: false },
	{ name: 'Lineage 3', index: 2, active: false },
	{ name: 'Lineage 4', index: 3, active: false },
])

const viewer = ref(null)
const store = useEmbeddingsStore()

// Row arrays for the active embedding. activeRows holds every cell; displayRows
// is the filtered view (or the same array when no filter is applied). Rows are
// shared references, so writing expression in place updates both.
const activeRows = shallowRef([])
const displayRows = shallowRef([])

watch(selectedColorOption, (newVal) => {
	if (newVal !== 'Gene') {
		clearGeneSelection()
		lineageTypes.value.forEach((item) => (item.active = false))
	}
})

// ---- data loading -------------------------------------------------------

// Re-apply the selected gene/lineage to the active embedding. The values are
// aligned per (kind, dim), so after switching views we refetch - a cache hit in
// the shared store, not a network call.
const reapplyAnnotation = async () => {
	if (selectedGene.value) {
		const values = await store.getExpressionVector(selectedGene.value, kind.value, dim.value)
		geneExpression.value = values
		writeExpression(values)
	} else if (activeLineage.value) {
		const values = await store.getLineageVector(activeLineage.value, kind.value, dim.value)
		geneExpression.value = values
		writeExpression(values)
	}
}

const loadActiveEmbedding = async () => {
	isLoading.value = true
	try {
		const entry = await store.fetchEmbedding(kind.value, dim.value)
		activeRows.value = entry.rows
		if (cellTypes.value.length === 0) {
			cellTypes.value = entry.cellTypes.map((name, index) => ({ name, index, active: true }))
		}
		await reapplyAnnotation()
		applyCurrentFilter()
		dataVersion.value++
	} catch (err) {
		console.error('Error loading embedding:', err)
		activeRows.value = []
		displayRows.value = []
	} finally {
		isLoading.value = false
	}
}

// Fast path when the embedding is already in the shared store (e.g. another
// graph on the page loaded it): no network, just re-point the arrays.
// isLoading MUST still be cleared here - a freshly mounted graph starts with
// isLoading=true, and on client-side navigation this cached path is the only
// code that runs, so forgetting to clear it would leave the skeleton up forever.
const ensureActiveEmbedding = async () => {
	if (store.hasEmbedding(kind.value, dim.value)) {
		isLoading.value = true
		try {
			const entry = store.getEmbeddingIfCached(kind.value, dim.value)
			activeRows.value = entry.rows
			if (cellTypes.value.length === 0) {
				cellTypes.value = entry.cellTypes.map((name, index) => ({ name, index, active: true }))
			}
			await reapplyAnnotation()
			applyCurrentFilter()
			dataVersion.value++
		} catch (err) {
			console.error('Error loading embedding:', err)
			activeRows.value = []
			displayRows.value = []
		} finally {
			isLoading.value = false
		}
	} else {
		await loadActiveEmbedding()
	}
}

// Load lazily: only the visible embedding is fetched (UMAP 2D on mount; t-SNE
// and the 3D views on first switch).
watch([kind, dim], () => {
	ensureActiveEmbedding()
})

onMounted(() => {
	ensureActiveEmbedding()
})

// ---- expression / lineage ------------------------------------------------

// Write the aligned expression vector into the rows' expression slot. No
// cell_id dict lookups, no array rebuilds - one tight loop over plain arrays.
const writeExpression = (values) => {
	const rows = activeRows.value
	if (!rows.length) return
	const idx = store.exprIndexFor(dim.value)
	for (let i = 0; i < rows.length; i++) {
		rows[i][idx] = values[i] !== undefined ? values[i] : 0
	}
}

const searchGeneExpression = async (gene) => {
	try {
		isLoading.value = true
		selectedGene.value = gene
		activeLineage.value = null
		lineageTypes.value.forEach((item) => (item.active = false))
		const values = await store.getExpressionVector(gene, kind.value, dim.value)
		geneExpression.value = values
		writeExpression(values)
		dataVersion.value++
	} catch (err) {
		console.error('Error fetching gene expression:', err)
		geneExpression.value = []
	} finally {
		isLoading.value = false
		emit('gene-fetched')
	}
}

const SelectLineage = async (index) => {
	try {
		isLoading.value = true
		lineageTypes.value.forEach((item) => (item.active = false))
		lineageTypes.value[index].active = true
		activeLineage.value = lineageTypes.value[index].name
		selectedGene.value = null
		const values = await store.getLineageVector(activeLineage.value, kind.value, dim.value)
		geneExpression.value = values
		writeExpression(values)
		dataVersion.value++
	} catch (err) {
		console.error('Error fetching lineage expression:', err)
		geneExpression.value = []
	} finally {
		isLoading.value = false
		emit('gene-fetched')
	}
}

const clearGeneSelection = () => {
	selectedGene.value = null
	activeLineage.value = null
	geneExpression.value = []
	lineageTypes.value.forEach((item) => (item.active = false))

	const rows = activeRows.value
	if (rows.length) {
		const idx = store.exprIndexFor(dim.value)
		for (let i = 0; i < rows.length; i++) rows[i][idx] = 0
	}
	dataVersion.value++
}

// ---- filtering -----------------------------------------------------------

const activeFilterNames = () => {
	const filters = selectedFilterOption.value === 'Source' ? cellTypes.value : clusters.value
	return filters.filter((item) => item.active).map((item) => item.name)
}

const applyCurrentFilter = () => {
	if (!selectedFilterOption.value) {
		displayRows.value = activeRows.value
		return
	}
	// Row index of the attribute being filtered on:
	//   2D: source=3, cluster=4   3D: source=4, cluster=5
	const attrIdx =
		selectedFilterOption.value === 'Source' ? (dim.value === 3 ? 4 : 3) : dim.value === 3 ? 5 : 4
	const active = activeFilterNames()
	displayRows.value = activeRows.value.filter((point) => active.includes(point[attrIdx]))
}

const FilterCellType = (index) => {
	cellTypes.value[index].active = !cellTypes.value[index].active
	applyCurrentFilter()
	dataVersion.value++
}

const FilterCluster = (index) => {
	clusters.value[index].active = !clusters.value[index].active
	applyCurrentFilter()
	dataVersion.value++
}

const resetFilter = () => {
	cellTypes.value.forEach((item) => (item.active = true))
	clusters.value.forEach((item) => (item.active = true))
	displayRows.value = activeRows.value
	dataVersion.value++
}

// Used by the co-expression page, which passes its own filter arrays.
const applyExternalFilters = (appliedFilters) => {
	const list = Array.isArray(appliedFilters) ? appliedFilters : appliedFilters.value
	const attrIdx =
		selectedFilterOption.value === 'Source' ? (dim.value === 3 ? 4 : 3) : dim.value === 3 ? 5 : 4
	const active = list.filter((item) => item.active).map((item) => item.name)
	displayRows.value = activeRows.value.filter((point) => active.includes(point[attrIdx]))
	dataVersion.value++
}

const setFilterBySource = (sources) => {
	selectedFilterOption.value = 'Source'
	applyExternalFilters(sources)
}

const setFilterByCluster = (clustersToFilter) => {
	selectedFilterOption.value = 'Cluster'
	applyExternalFilters(clustersToFilter)
}

// ---- toolbar handlers ----------------------------------------------------

const handleVisualizationChange = (value) => {
	selectedVisualizationType.value = value
}

const set3DMode = (mode) => {
	activate3DMode.value = mode
}

const setPlotType = (type) => {
	selectedVisualizationType.value = type
}

const setGeneSearch = (gene) => {
	searchGeneExpression(gene)
}

defineExpose({
	isLoading,
	set3DMode,
	setPlotType,
	resetFilter,
	setGeneSearch,
	geneExpression,
	activeRows,
	kind,
	dim,
	setFilterBySource,
	setFilterByCluster,
	clearGeneSelection,
	selectedColorOption,
	selectedFilterOption,
	updatePointColors: (colors) => {
		viewer.value.updatePointColors(colors)
	},
})
</script>

<style></style>
