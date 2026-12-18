import { test } from 'node:test';
import assert from 'node:assert/strict';
import { captionGroups, captionWords, isWeakCaption } from './captions-core.js';

const A = 'PLTN terapung butuh sistem tambat andal untuk menjaga posisi kapal';
let id = 0;
const row = (caption, userId, platform = 'twitter', accountId = userId * 10) => ({ id: ++id, caption, userId, platform, accountId });

test('captionWords: tagar, link, mention, emoji & gaya huruf diabaikan', () => {
	assert.deepEqual(captionWords('Halo, 𝗗𝘂𝗻𝗶𝗮! 🌍 #PLTN #Énergi @budi https://x.com/a?b=1'), ['halo', 'dunia']);
	assert.ok(isWeakCaption(''));
	assert.ok(isWeakCaption('Pintu masuk #InovasiEnergi #PLTNTerapung #EnergiBersih #MasaDepan #Laut'));
	assert.ok(!isWeakCaption(A));
});

test('captionGroups: sama persis per cakupan', () => {
	const scope = (rows) => captionGroups(rows).same.map((g) => g.scope);
	assert.deepEqual(scope([row(A, 1), row(`${A.toUpperCase()}!! #tagar`, 2)]), ['users']);
	assert.deepEqual(scope([row(A, 1), row(A, 1, 'twitter', 11)]), ['accounts']);
	assert.deepEqual(scope([row(A, 1), row(A, 1, 'threads', 12)]), ['platforms']);
	assert.deepEqual(scope([row(A, 1), row('Cuaca hari ini cerah sekali di pantai', 2)]), []);
	assert.deepEqual(scope([row('Pintu masuk', 1), row('Pintu masuk', 2)]), []);
});

test('captionGroups: mirip dengan persentase; yang sama persis saja bukan kelompok mirip', () => {
	const { same, near } = captionGroups([row(A, 1), row(A.replace('andal', 'kuat'), 2), row('Cuaca hari ini cerah sekali di pantai', 3)]);
	assert.equal(same.length, 0);
	assert.equal(near.length, 1);
	assert.deepEqual(near[0].items.map((r) => Math.round(r.sim * 100)), [100, 82]);
	assert.equal(captionGroups([row(A, 1), row(A, 2)]).near.length, 0);
});
