import { test } from 'node:test';
import assert from 'node:assert/strict';
import { embedFor, youtubeId, isShareLink } from '../embed.js';
import { fromFxTwitter } from './media-preview.js';

test('embedFor: tiap platform → embed resmi / fxtwitter', () => {
	assert.deepEqual(embedFor('twitter', 'https://x.com/jack/status/20?s=20'), { kind: 'x', id: '20' });
	assert.deepEqual(embedFor('twitter', 'https://twitter.com/i/status/123'), { kind: 'x', id: '123' });
	assert.equal(embedFor('youtube', 'https://youtu.be/dQw4w9WgXcQ').src, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');
	assert.equal(embedFor('youtube', 'https://youtube.com/shorts/dQw4w9WgXcQ').ratio, '9 / 16');
	assert.equal(youtubeId('https://www.youtube.com/watch?feature=x&v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
	assert.match(embedFor('tiktok', 'https://www.tiktok.com/@a.b/video/6718335390845095173').src, /player\/v1\/6718335390845095173/);
	assert.match(embedFor('tiktok', 'https://www.tiktok.com/@a/photo/1').src, /embed\/v2\/1$/);
	assert.equal(embedFor('instagram', 'https://instagram.com/user/reels/AbC-1/').src, 'https://www.instagram.com/reel/AbC-1/embed/captioned/');
	assert.equal(embedFor('threads', 'https://www.threads.net/@user.x/post/Cx1').src, 'https://www.threads.com/@user.x/post/Cx1/embed');
	assert.match(embedFor('facebook', 'https://www.facebook.com/page/videos/1').src, /plugins\/video\.php\?href=https%3A/);
	assert.match(embedFor('facebook', 'https://www.facebook.com/story.php?story_fbid=1&id=2').src, /plugins\/post\.php/);
	assert.match(embedFor('facebook', 'https://www.facebook.com/page/posts/123').src, /plugins\/post\.php/);
	for (const u of ['https://www.facebook.com/profile.php?id=1', 'https://www.facebook.com/people/A/pfbid0/', 'https://www.facebook.com/someone/', 'https://www.facebook.com/share/1QyzVroBC3/']) assert.equal(embedFor('facebook', u), null);
	for (const u of ['https://vt.tiktok.com/ZS1/', 'https://www.threads.com/share/Dt', 'https://www.facebook.com/share/1Q/']) assert.equal(isShareLink(u), true);
	assert.equal(isShareLink('https://www.tiktok.com/@a/video/1'), false);
	for (const [p, u] of [['twitter', 'https://x.com/jack'], ['tiktok', 'https://vm.tiktok.com/ZS1'], ['instagram', null], ['other', 'https://a.b']]) assert.equal(embedFor(p, u), null);
});

test('fromFxTwitter: teks, penulis, media; tanpa tweet → null', () => {
	const post = fromFxTwitter({
		tweet: {
			text: 'halo',
			author: { name: 'A', screen_name: 'a', avatar_url: 'https://pbs.twimg.com/x_normal.jpg' },
			likes: 3,
			media: { all: [{ type: 'photo', url: 'https://pbs.twimg.com/1.jpg' }, { type: 'video', url: 'https://video.twimg.com/1.mp4', thumbnail_url: 'https://pbs.twimg.com/t.jpg' }, { type: 'photo', url: 'http://bad' }] }
		}
	});
	assert.equal(post.author.avatar, 'https://pbs.twimg.com/x_400x400.jpg');
	assert.deepEqual(post.items.map((i) => [i.kind, i.poster]), [['image', null], ['video', 'https://pbs.twimg.com/t.jpg']]);
	assert.equal(post.stats.likes, 3);
	assert.equal(post.stats.views, null);
	assert.equal(fromFxTwitter({ tweet: { replying_to: 'b', replying_to_status: '42' } }).replyingToStatus, '42');
	assert.equal(fromFxTwitter({ code: 404 }), null);
});
