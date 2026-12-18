import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engagementTarget, nextFetchAt, xStats, youtubeStats, parseCount, tiktokPage, instagramPage, threadsPage, extraStats, mergeStats } from './engagement-core.js';

const H = 3600000;

test('engagementTarget: sumber per platform', () => {
	assert.deepEqual(engagementTarget('twitter', 'https://x.com/a/status/123?s=20'), { kind: 'x', id: '123' });
	assert.deepEqual(engagementTarget('youtube', 'https://youtu.be/dQw4w9WgXcQ'), { kind: 'youtube', id: 'dQw4w9WgXcQ' });
	assert.equal(engagementTarget('twitter', 'https://x.com/a'), null);
	assert.equal(engagementTarget('facebook', 'https://facebook.com/a/posts/1'), null);
	assert.equal(engagementTarget('instagram', 'https://www.instagram.com/reel/abc/?x=1').url, 'https://www.instagram.com/reel/abc/embed/captioned/');
	assert.equal(engagementTarget('threads', 'https://www.threads.com/@a.b/post/Dh_1?xmt=z').url, 'https://www.threads.com/@a.b/post/Dh_1/embed');
	assert.equal(engagementTarget('tiktok', 'https://www.tiktok.com/@a/photo/772').url, 'https://www.tiktok.com/@i/video/772');
	assert.deepEqual(engagementTarget('tiktok', 'https://vt.tiktok.com/ZSabc/'), { kind: 'share' });
	assert.equal(engagementTarget('instagram', 'https://instagram.com/akun'), null);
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

test('parseCount: pemisah ribuan & singkatan', () => {
	for (const [a, b] of [['0', 0], ['1,234', 1234], ['12.3K', 12300], ['1M', 1000000], ['', null], ['abc', null]]) assert.equal(parseCount(a), b);
});

test('nextFetchAt: halaman publik lebih jarang', () => {
	const now = new Date('2026-12-19T00:00:00Z');
	const h = (age) => (nextFetchAt(new Date(now - age * H), now, 0, true) - now) / H;
	assert.deepEqual([h(3), h(48), h(240)], [6, 24, 72]);
});

test('tiktokPage: angka, terhapus, privat, halaman tak dikenal', () => {
	const page = (d) => `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { 'webapp.video-detail': d } })}</script>`;
	assert.deepEqual(tiktokPage(page({ statusCode: 0, itemInfo: { itemStruct: { stats: { playCount: 146, diggCount: 5, shareCount: 1, commentCount: 0 } } } })), { state: 'ok', stats: { views: 146, likes: 5, reposts: 1, replies: 0 } });
	assert.equal(tiktokPage(page({ statusCode: 10204 })).state, 'notfound');
	assert.equal(tiktokPage(page({ statusCode: 10222 })).state, 'blocked');
	assert.equal(tiktokPage('<html>captcha</html>').state, 'error');
});

test('instagramPage: video (JSON), foto (teks), embed ditolak', () => {
	const video = String.raw`{\"video_view_count\":20,\"edge_media_to_comment\":{\"count\":3},\"edge_liked_by\":{\"count\":7}}`;
	assert.deepEqual(instagramPage(video), { state: 'ok', stats: { views: 20, likes: 7, reposts: null, replies: 3 } });
	assert.deepEqual(instagramPage('<div class="SocialProof"><a href="x">1,234 likes</a></div>').stats, { views: null, likes: 1234, reposts: null, replies: null });
	assert.equal(instagramPage('<div class="EmbedBroken">').state, 'blocked');
	assert.equal(instagramPage('<html></html>').state, 'error');
});

test('threadsPage: urutan ikon, tanpa angka = 0', () => {
	const icon = (n) => `<span class="ActionBarIcon"><svg></svg>${n ? `<span class="ActionBarCount">${n}</span>` : ''}</span>`;
	const bar = (...n) => `<div class="ActionBarContainer">${n.map(icon).join('')}</div>`;
	assert.deepEqual(threadsPage(bar('1.2K', '', '4', '1')), { state: 'ok', stats: { views: null, likes: 1200, replies: 0, reposts: 4 } });
	assert.equal(threadsPage('<p>Post not available</p>').state, 'blocked');
	assert.equal(threadsPage(bar('1', '2')).state, 'error');
});

test('extraStats & mergeStats: melengkapi angka kosong tanpa menimpa', () => {
	assert.equal(engagementTarget('threads', 'https://www.threads.com/@a/post/Dh_1?x=1').post, 'https://www.threads.com/@a/post/Dh_1');
	assert.equal(engagementTarget('instagram', 'https://www.instagram.com/p/abc/').post, 'https://www.instagram.com/p/abc/');
	assert.deepEqual(extraStats('threads', '{"view_counts":6} {"view_counts":6}'), { views: 6 });
	assert.deepEqual(extraStats('threads', '{"view_counts":6} {"view_counts":9}'), { views: null });
	const og = extraStats('instagram', '<meta property="og:description" content="1,234 likes, 5 comments - akun on May 1" />');
	assert.deepEqual(og, { likes: 1234, replies: 5 });
	assert.deepEqual(mergeStats({ state: 'ok', stats: { views: null, likes: 7, reposts: null, replies: null } }, og).stats, { views: null, likes: 7, reposts: null, replies: 5 });
	assert.equal(mergeStats({ state: 'blocked' }, og).state, 'ok');
	assert.equal(mergeStats({ state: 'blocked' }, {}).state, 'blocked');
});
