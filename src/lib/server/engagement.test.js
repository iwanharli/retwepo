import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engagementTarget, nextFetchAt, xStats, youtubeStats } from './engagement-core.js';

const H = 3600000;

test('engagementTarget: X & YouTube saja', () => {
	assert.deepEqual(engagementTarget('twitter', 'https://x.com/a/status/123?s=20'), { kind: 'x', id: '123' });
	assert.deepEqual(engagementTarget('youtube', 'https://youtu.be/dQw4w9WgXcQ'), { kind: 'youtube', id: 'dQw4w9WgXcQ' });
	assert.equal(engagementTarget('twitter', 'https://x.com/a'), null);
	assert.equal(engagementTarget('instagram', 'https://instagram.com/p/abc/'), null);
});

test('nextFetchAt: jadwal sesuai umur, mundur saat gagal, berhenti setelah 30 hari', () => {
	const now = new Date('2026-12-19T00:00:00Z');
	const ago = (h) => new Date(now.getTime() - h * H);
	const after = (d) => (d ? (d.getTime() - now.getTime()) / H : null);
	assert.equal(after(nextFetchAt(ago(3), now)), 2);
	assert.equal(after(nextFetchAt(ago(48), now)), 12);
	assert.equal(after(nextFetchAt(ago(10 * 24), now)), 24);
	assert.equal(nextFetchAt(ago(30 * 24), now), null);
	assert.equal(after(nextFetchAt(ago(3), now, 1)), 1);
	assert.equal(after(nextFetchAt(ago(3), now, 3)), 4);
	assert.equal(after(nextFetchAt(ago(3), now, 10)), 24);
});

test('xStats & youtubeStats: angka valid saja', () => {
	assert.deepEqual(xStats({ views: 1200, likes: 5, retweets: 2, replies: null }), { views: 1200, likes: 5, reposts: 2, replies: null });
	const m = youtubeStats({ items: [{ id: 'a', statistics: { viewCount: '99', likeCount: '7', commentCount: '1' } }, { id: 'b' }] });
	assert.deepEqual(m.get('a'), { views: 99, likes: 7, reposts: null, replies: 1 });
	assert.equal(m.has('b'), false);
	assert.equal(youtubeStats(null).size, 0);
});
