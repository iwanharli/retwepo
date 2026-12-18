import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseClock, clockValue, parsePostedAt, sameMinute, parsePeriod } from './dates.js';
import { lockedBefore, isRecapLocked } from '../constants.js';

test('parsePostedAt: datetime-local WIB → Date, kosong/tidak valid → null', () => {
	assert.equal(parsePostedAt('2026-08-17T12:01')?.toISOString(), '2026-08-17T05:01:00.000Z');
	assert.equal(parsePostedAt('2026-01-01T00:30')?.toISOString(), '2025-12-31T17:30:00.000Z');
	for (const v of [null, '', '2026-08-17', '2026-08-17T24:00', '2026-02-31T10:00', '2026-13-01T10:00', 'x']) assert.equal(parsePostedAt(v), null);
});

test('sameMinute: detik diabaikan', () => {
	assert.equal(sameMinute('2026-08-17T05:01:14.532Z', '2026-08-17T05:01:00.000Z'), true);
	assert.equal(sameMinute('2026-08-17T05:01:59Z', '2026-08-17T05:02:00Z'), false);
});

test('clockValue: jam bulat → angka, HH:MM → teks rapi, tidak valid → null', () => {
	assert.equal(clockValue('8'), 8);
	assert.equal(clockValue('08'), 8);
	assert.equal(clockValue('8.30'), '08:30');
	assert.equal(clockValue('17:59'), '17:59');
	for (const v of [null, '', '24', '12:60', 'x']) assert.equal(clockValue(v), null);
});

test('parseClock: HH:MM dan jam bulat → menit', () => {
	assert.equal(parseClock('08:30'), 510);
	assert.equal(parseClock('8.05'), 485);
	assert.equal(parseClock('00:00'), 0);
	assert.equal(parseClock('23:59', true), 1439);
	assert.equal(parseClock('17'), 1020);
	assert.equal(parseClock('17', true), 1079); // jam bulat sebagai batas akhir = 17.59
	assert.equal(parseClock('17:00', true), 1020);
});

test('parseClock: tidak valid → null', () => {
	for (const v of [null, '', '24:00', '12:60', 'ab', '8:5', '-1']) assert.equal(parseClock(v), null);
});

test('lockedBefore: bulan lalu terkunci mulai tanggal RECAP_LOCK_DAY (WIB)', () => {
	const at = (s) => lockedBefore(new Date(s)).toISOString();
	assert.equal(at('2026-12-18T10:00:00+07:00'), '2026-11-30T17:00:00.000Z'); // 1 Des WIB
	assert.equal(at('2026-12-04T23:59:00+07:00'), '2026-10-31T17:00:00.000Z'); // 1 Nov WIB, November masih terbuka
	assert.equal(at('2026-12-05T00:00:00+07:00'), '2026-11-30T17:00:00.000Z');
	assert.equal(at('2027-01-02T08:00:00+07:00'), '2026-11-30T17:00:00.000Z'); // lintas tahun
	assert.equal(isRecapLocked('2026-11-30T23:59:00+07:00', new Date('2026-12-05T00:00:00+07:00')), true);
	assert.equal(isRecapLocked('2026-12-01T00:00:00+07:00', new Date('2026-12-05T00:00:00+07:00')), false);
});

test('parsePeriod: tanggal valid, kosong/tidak valid → null, terbalik ditukar', () => {
	assert.deepEqual(parsePeriod('2026-01-01', '2026-01-31'), ['2026-01-01', '2026-01-31']);
	assert.deepEqual(parsePeriod('2026-02-10', '2026-02-01'), ['2026-02-01', '2026-02-10']);
	assert.deepEqual(parsePeriod('', '2026-02-30'), [null, null]);
	assert.deepEqual(parsePeriod('2026-03-01', null), ['2026-03-01', null]);
});
