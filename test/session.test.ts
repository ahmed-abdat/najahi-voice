import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CallSession} from '../src/session.ts';
import {DemoSource} from '../src/najahi/source.ts';
import {digitsFromSpeech, normNumber, numberShardKey} from '../src/najahi/normalize.ts';

const quiet = {info() {}, error() {}} as unknown as Console;

test('normalizes Arabic-Indic digits and leading zeros', () => {
  assert.equal(normNumber('٠٠١٢٣٤٥'), '12345');
  assert.equal(numberShardKey('12345', 16), 12345 % 16);
  assert.equal(digitsFromSpeech('رقمي 1 2 3 4 5'), '12345');
});

test('keypad flow: pick Arabic, type number, hear the result', async () => {
  const sent: Record<string, unknown>[] = [];
  const s = new CallSession((m) => sent.push(m), new DemoSource(), quiet);
  await s.handle({type: 'setup', callSid: 'CA1', customParameters: {edition: 'bac-2026'}});
  for (const d of ['1', '1', '2', '3', '4', '5', '#']) await s.handle({type: 'dtmf', digit: d});
  const spoken = sent.filter((m) => m.type === 'text').map((m) => String(m.token));
  assert.ok(spoken.at(-1)!.includes('مريم سيدي'));
  assert.ok(spoken.at(-1)!.includes('15 فاصلة 42'));
});

test('unknown number says not found in French', async () => {
  const sent: Record<string, unknown>[] = [];
  const s = new CallSession((m) => sent.push(m), new DemoSource(), quiet);
  for (const d of ['2', '9', '9', '#']) await s.handle({type: 'dtmf', digit: d});
  assert.match(String(sent.at(-1)!.token), /pas trouvé/);
});
