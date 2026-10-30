import type { HNItem } from './fetch-hn-item';

function createMerger(freshItems: HNItem[], existingItem: HNItem) {
	const existingById = new Map<number, HNItem>();
	const freshIds = new Set<number>();
	function index(node: HNItem) {
		existingById.set(node.id, node);
		for (const child of node.comments) index(child);
	}
	function reserve(node: HNItem) {
		freshIds.add(node.id);
		for (const child of node.comments) reserve(child);
	}
	index(existingItem);
	for (const item of freshItems) reserve(item);

	// Fresh placement wins across the entire tree, including retained preview branches.
	function retain(node: HNItem): HNItem[] {
		if (freshIds.has(node.id)) return [];
		return [{ ...node, comments: node.comments.flatMap(retain) }];
	}
	function merge(node: HNItem): HNItem {
		return {
			...node,
			comments: [
				...node.comments.map(merge),
				...(existingById.get(node.id)?.comments ?? []).flatMap(retain)
			]
		};
	}
	return { merge, freshIds };
}

export function mergeAdditive(freshItem: HNItem, existingItem: HNItem): HNItem {
	return createMerger([freshItem], existingItem).merge(freshItem);
}

export function mergeHydratedItems(root: HNItem, hydratedItems: HNItem[]): HNItem {
	const byId = new Map(hydratedItems.map((item) => [item.id, item]));
	const { merge, freshIds } = createMerger(hydratedItems, root);
	function walk(node: HNItem): HNItem[] {
		const hydrated = byId.get(node.id);
		if (hydrated) return [merge({ ...hydrated, level: node.level })];
		if (freshIds.has(node.id)) return [];
		return [{ ...node, comments: node.comments.flatMap(walk) }];
	}
	return { ...root, comments: root.comments.flatMap(walk) };
}
