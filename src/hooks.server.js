import { redirect } from '@sveltejs/kit';
import { SESSION_COOKIE, validateSessionToken, setSessionCookie, deleteSessionCookie, homeFor } from '#lib/server/auth.js';
import { db } from '#lib/server/db/index.js';
import { uploadRoot } from '#lib/server/uploads.js';
import { purgeDeletedRecaps } from '#lib/server/purge-core.js';
import { runReminders } from '#lib/server/reminders.js';
import { runEngagement } from '#lib/server/engagement.js';
import { ENGAGEMENT_FETCH } from '$app/env/private';
import { dev } from '$app/environment';
import { DELETED_RETENTION_DAYS } from '#lib/constants.js';

// halaman yang bisa dibuka tanpa login
const PUBLIC = ['/login', '/auth/', '/privacy', '/terms'];

export async function handle({ event, resolve }) {
	const token = event.cookies.get(SESSION_COOKIE);
	event.locals.user = null;
	event.locals.session = null;

	if (token) {
		const { session, user } = await validateSessionToken(token);
		if (session) {
			setSessionCookie(event, token, session.expiresAt);
			event.locals.user = user;
			event.locals.session = session;
		} else {
			deleteSessionCookie(event);
		}
	}

	const { pathname } = event.url;
	const user = event.locals.user;
	const isPublic = PUBLIC.some((p) => pathname.startsWith(p));

	if (!isPublic && pathname !== '/logout') {
		if (!user) redirect(303, '/login');

		const home = homeFor(user);
		const approved = user.status === 'approved';

		if (pathname.startsWith('/admin') && !(approved && user.role === 'admin')) redirect(303, home);
		if (pathname.startsWith('/app') && !approved) redirect(303, home);
		if (pathname.startsWith('/uploads') && !approved) redirect(303, home);
		if (pathname === '/register' && !['incomplete', 'rejected'].includes(user.status)) redirect(303, home);
		if (pathname === '/pending' && approved) redirect(303, home);
		if (pathname === '/') redirect(303, home);
	}

	return resolve(event);
}

// ---- Tugas terjadwal: bersihkan rekap yang sudah lama dihapus admin (sekali sehari)

const DAY_MS = 24 * 60 * 60 * 1000;

async function runPurge() {
	try {
		const res = await purgeDeletedRecaps(globalThis.__retwepoPg, { uploadDir: uploadRoot(), days: DELETED_RETENTION_DAYS });
		if (res.recaps) console.log(`[purge] ${res.recaps} rekap & ${res.files} file dibersihkan (${(res.freedBytes / 1024 / 1024).toFixed(1)} MB)`);
	} catch (e) {
		console.error('[purge] gagal:', e.message);
	}
}

// ---- Tugas terjadwal: pengingat rekap ke user (dicek tiap 15 menit; query idempoten)
async function runReminderJob() {
	try {
		const res = await runReminders();
		if (res.daily || res.inactive) console.log(`[pengingat] ${res.daily} belum rekap hari ini, ${res.inactive} tidak aktif`);
	} catch (e) {
		console.error('[pengingat] gagal:', e.message);
	}
}

// ---- Tugas terjadwal: engagement (tiap 15 menit; jadwal per rekap di engagement-core.js)
async function runEngagementJob() {
	try {
		const res = await runEngagement();
		if (res && res.ok + res.notfound + res.nopost + res.failed) console.log(`[engagement] ${res.ok} diperbarui, ${res.notfound} tidak ditemukan, ${res.nopost} bukan postingan, ${res.failed} gagal`);
	} catch (e) {
		console.error('[engagement] gagal:', e.message);
	}
}

export function init() {
	void db; // memastikan koneksi database sudah dibuat
	// cegah timer ganda saat dev server memuat ulang modul
	clearTimeout(globalThis.__retwepoPurgeStart);
	clearInterval(globalThis.__retwepoPurgeTimer);
	globalThis.__retwepoPurgeStart = setTimeout(runPurge, 60 * 1000); // 1 menit setelah server menyala
	globalThis.__retwepoPurgeTimer = setInterval(runPurge, DAY_MS);
	clearInterval(globalThis.__retwepoReminderTimer);
	globalThis.__retwepoReminderTimer = setInterval(runReminderJob, 15 * 60 * 1000);
	clearTimeout(globalThis.__retwepoEngagementStart);
	clearInterval(globalThis.__retwepoEngagementTimer);
	if (ENGAGEMENT_FETCH ? ENGAGEMENT_FETCH === 'on' : !dev) {
		globalThis.__retwepoEngagementStart = setTimeout(runEngagementJob, 2 * 60 * 1000);
		globalThis.__retwepoEngagementTimer = setInterval(runEngagementJob, 15 * 60 * 1000);
	}
}

// ---- Error tak terduga: catat di log server dengan kode referensi yang juga ditampilkan ke user
export function handleError({ error, event, status }) {
	const id = crypto.randomUUID().slice(0, 8).toUpperCase();
	if (status !== 404) console.error(`[error ${id}] ${event.request.method} ${event.url.pathname}`, error);
	return { message: status === 404 ? 'Not Found' : 'Internal Error', id };
}
