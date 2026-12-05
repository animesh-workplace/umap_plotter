<template>
	<div>
		<Skeleton height="34rem" v-if="isLoading" />

		<div v-else>
			<PlotsUMAP3D
				v-if="dim === 3"
				ref="activeGraph"
				:colorScheme="colorScheme"
				:scatterData="scatterData"
				:dataVersion="dataVersion"
				:colorBy="colorBy"
			/>
			<PlotsUMAP2D
				v-else
				ref="activeGraph"
				:colorScheme="colorScheme"
				:scatterData="scatterData"
				:dataVersion="dataVersion"
				:colorBy="colorBy"
			/>
		</div>
	</div>
</template>

<script setup>
// Renders the active embedding (UMAP or t-SNE share the same plot components;
// only the dimensionality differs). The parent passes exactly one row array -
// the previously four per-view arrays are gone - plus a dataVersion counter
// that the plots watch instead of deep-watching the data.
const props = defineProps({
	isLoading: { type: Boolean, default: true },
	colorScheme: { type: String, default: '#5470c6' },
	colorBy: { type: String, default: null },
	dim: { type: Number, default: 2 },
	scatterData: { type: Array, default: () => [] },
	dataVersion: { type: Number, default: 0 },
})

const activeGraph = ref(null)

defineExpose({
	activeGraph,
	updatePointColors: (colors) => {
		activeGraph.value?.updatePointColors(colors)
	},
})
</script>
