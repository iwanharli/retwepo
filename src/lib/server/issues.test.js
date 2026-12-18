import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findRepeats, recapIssues, suspendedAccounts } from './issues-core.js';
import { urlKey } from '../constants.js';

const at = '2026-12-10T03:00:00Z';
const rec = (o) => ({ type: 'post', platform: 'twitter', username: 'budi', url: 'https://x.com/budi/status/1', postUrl: null, state: 'ok', postedAt: at, createdAt: at, ...o });

test('recapIssues: rekap wajar & link share yang belum diurai tidak ditandai', () => {
	assert.deepEqual(recapIssues(rec()), []);
	assert.deepEqual(recapIssues(rec({ url: null })), []);
	assert.deepEqual(recapIssues(rec({ platform: 'tiktok', url: 'https://vt.tiktok.com/ZSabc/', state: null })), []);
});

test('recapIssues: tiap alasan', () => {
	const fb = { platform: 'facebook', url: 'https://www.facebook.com/share/1Abc/' };
	assert.deepEqual(recapIssues(rec({ url: 'https://x.com/budi' })), ['nopost']);
	assert.deepEqual(recapIssues(rec({ ...fb, state: 'nopost', postUrl: 'https://www.facebook.com/people/A/pfbid0/' })), ['nopost']);
	assert.deepEqual(recapIssues(rec({ ...fb, state: 'nopost', postUrl: 'https://www.facebook.com/story.php?story_fbid=1&id=2&comment_id=3' })), ['comment']);
	assert.deepEqual(recapIssues(rec({ state: 'notfound' })), ['gone']);
	assert.deepEqual(recapIssues(rec({ url: 'https://x.com/lain/status/1' })), ['username']);
	assert.deepEqual(recapIssues(rec(), true), ['repeat']);
	assert.deepEqual(recapIssues(rec({ createdAt: '2026-12-13T03:00:01Z' })), ['late']);
	assert.deepEqual(recapIssues(rec({ createdAt: '2026-12-13T02:59:00Z' })), []);
});

test('recapIssues: link panel boleh profil, komentar, atau milik akun lain', () => {
	for (const url of ['https://x.com/budi', 'https://x.com/lain/status/1']) assert.deepEqual(recapIssues(rec({ type: 'reply', url })), []);
	assert.deepEqual(recapIssues(rec({ type: 'reply', platform: 'facebook', url: 'https://www.facebook.com/a/posts/1?comment_id=3', state: 'nopost' })), []);
});

test('findRepeats: link share berbeda ke postingan yang sama; rekap pertama tidak ditandai', () => {
	const row = (id, url, postUrl = null) => ({ id, urlKey: urlKey(url), postUrl });
	const vid = 'https://www.tiktok.com/@a/video/77?_r=1';
	assert.deepEqual([...findRepeats([row(1, 'https://vt.tiktok.com/A/', vid), row(2, 'https://vt.tiktok.com/B/', vid), row(3, 'https://www.tiktok.com/@a/video/77'), row(4, 'https://vt.tiktok.com/C/')])], [[2, 1], [3, 1]]);
	// komentar berbeda di postingan Facebook yang sama bukan pengulangan
	const c = (n) => `https://www.facebook.com/9/posts/5/?comment_id=${n}`;
	assert.deepEqual([...findRepeats([row(1, c(1)), row(2, c(2)), row(3, `${c(1)}&reply_comment_id=8`), row(4, c(1))])], [[4, 1]]);
});

test('urlKey: bentuk alamat Facebook yang berbeda → kunci sama', () => {
	for (const u of ['https://www.facebook.com/reel/5/?x=1', 'https://m.facebook.com/hal/videos/judul-video/5/', 'https://www.facebook.com/watch/?v=5', 'https://www.facebook.com/hal/posts/5']) assert.equal(urlKey(u), 'facebook.com/5');
	assert.equal(urlKey('https://www.facebook.com/hal/posts/pfbid0Ab'), 'facebook.com/hal/posts/pfbid0Ab');
});

test('suspendedAccounts: per akun, akun yang pulih & postingan akun lain tidak ikut', () => {
	const row = (accountId, username, o) => rec({ accountId, username, url: `https://x.com/${username}/status/1`, state: 'notfound', reason: 'suspended', fetchedAt: '2026-12-10T05:00:00Z', ...o });
	const ok = (fetchedAt) => ({ state: 'ok', reason: null, fetchedAt });
	const res = suspendedAccounts([
		row(1, 'budi'), row(1, 'budi'), row(1, 'budi', ok('2026-12-10T01:00:00Z')),
		row(2, 'pulih'), row(2, 'pulih', ok('2026-12-10T09:00:00Z')),
		row(3, 'hapus', { reason: 'deleted' }),
		row(4, 'panel', { type: 'reply' }), row(5, 'beda', { url: 'https://x.com/lain/status/1' })
	]);
	assert.deepEqual(res.map((a) => [a.username, a.lost, a.total]), [['budi', 2, 3]]);
});

test('recapIssues: x.com/i/status tidak memuat username', () => {
	assert.deepEqual(recapIssues(rec({ url: 'https://x.com/i/status/1' })), []);
});
