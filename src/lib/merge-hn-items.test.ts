import assert from 'node:assert/strict';
import test from 'node:test';
import type { HNItem } from './fetch-hn-item';
import { mergeAdditive, mergeHydratedItems } from './merge-hn-items.ts';

function item(id: number, comments: HNItem[] = []): HNItem {
	return {
		id,
		comments,
		title: '',
		points: null,
		user: 'tester',
		time: 0,
		time_ago: '',
		type: 'comment',
		content: '',
		url: '',
		domain: '',
		comments_count: comments.length,
		level: 0,
		kids: comments.map((child) => child.id)
	};
}

function ids(root: HNItem): number[] {
	return [root.id, ...root.comments.flatMap(ids)];
}

test('fresh placement removes moved comments from retained preview branches', () => {
	const preview = item(1, [item(2, [item(3, [item(4)])]), item(5)]);
	const before = structuredClone(preview);
	const result = mergeAdditive(item(1, [item(3)]), preview);
	assert.deepEqual(ids(result), [1, 3, 4, 2, 5]);
	assert.deepEqual(preview, before);
});

test('fresh nested placement wins even when the old location occurs first', () => {
	const preview = item(1, [item(2, [item(3, [item(4)])]), item(5)]);
	const fresh = item(1, [item(2), item(5, [item(3)])]);
	const result = mergeAdditive(fresh, preview);
	assert.deepEqual(ids(result), [1, 2, 5, 3, 4]);
});

test('hydration relocates comments across branches while retaining preview descendants', () => {
	const preview = item(1, [item(2, [item(3, [item(4)])]), item(5)]);
	const before = structuredClone(preview);
	const result = mergeHydratedItems(preview, [item(5, [item(3)])]);
	assert.deepEqual(ids(result), [1, 2, 5, 3, 4]);
	assert.deepEqual(preview, before);
});

test('fresh content and order win while unloaded preview children are preserved', () => {
	const preview = item(1, [item(2, [item(4)]), item(3)]);
	const fresh = item(1, [{ ...item(3), content: 'updated' }, item(2)]);
	const result = mergeAdditive(fresh, preview);
	assert.deepEqual(ids(result), [1, 3, 2, 4]);
	assert.equal(result.comments[0].content, 'updated');
	assert.deepEqual(mergeHydratedItems(preview, []), preview);
});
