import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseClock, clockValue } from './dates.js';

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
