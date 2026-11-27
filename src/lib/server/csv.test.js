import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csvResponse } from './csv.js';

const csv = async (rows, sep = ';') => (await csvResponse('x.csv', ['A'], rows, sep).text()).replace(/^﻿/, '').split('\r\n').slice(1);

test('csv: teks berawalan rumus dipaksa jadi teks', async () => {
	assert.deepEqual(await csv([['=HYPERLINK("http://x")'], ['+62812'], ['-1+1'], ['@budi'], ['\tx']]), ['"\'=HYPERLINK(""http://x"")"', "'+62812", "'-1+1", "'@budi", "'\tx"]);
});

test('csv: angka & teks biasa tidak diubah', async () => {
	assert.deepEqual(await csv([[-5], [12], ['budi'], [null], ['a;b']]), ['-5', '12', 'budi', '', '"a;b"']);
});
