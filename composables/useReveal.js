// Reveal-on-scroll: elements with [data-reveal] start hidden and slide in when
// they enter the viewport. CSS does the animation (see the page's scoped
// styles); this composable only toggles the `is-visible` class once, then
// stops observing. Honors prefers-reduced-motion by showing everything
// immediately.
export const useReveal = () => {
	onMounted(() => {
		const els = Array.from(document.querySelectorAll('[data-reveal]'))
		if (!els.length) return

		const reduced =
			window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
			!('IntersectionObserver' in window)

		if (reduced) {
			els.forEach((el) => el.classList.add('is-visible'))
			return
		}

		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						entry.target.classList.add('is-visible')
						observer.unobserve(entry.target)
					}
				}
			},
			{ threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
		)

		els.forEach((el) => observer.observe(el))

		onUnmounted(() => observer.disconnect())
	})
}
