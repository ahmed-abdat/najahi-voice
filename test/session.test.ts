import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CallSession, type Brain} from '../src/session.ts';
import {DemoSource} from '../src/najahi/source.ts';
import {Orientation} from '../src/najahi/orientation.ts';
import {digitsFromSpeech, normNumber, numberShardKey} from '../src/najahi/normalize.ts';
import {MAX_LOOKUPS, runTool, type ToolContext} from '../src/agent/tools.ts';
import {twilioSignature, validTwilioRequest} from '../src/twilio-signature.ts';

// These tests never call Claude: the agent is replaced by a fake brain, and tools are called directly.
const quiet = {info() {}, error() {}};

function ctx(lang: 'ar' | 'fr' = 'ar'): ToolContext {
  return {
    lang,
    edition: 'bac-2026',
    source: new DemoSource(),
    orientation: new Orientation(),
    call: {setLanguage() {}, endCall() {}},
    lookups: 0,
    result: null,
  };
}

test('normalizes Arabic-Indic digits and leading zeros', () => {
  assert.equal(normNumber('٠٠١٢٣٤٥'), '12345');
  assert.equal(numberShardKey('12345', 16), 12345 % 16);
  assert.equal(digitsFromSpeech('رقمي 1 2 3 4 5'), '12345');
});

test('lookup_result: finds the demo candidate and gives a spoken Arabic summary', async () => {
  const c = ctx('ar');
  const out = await runTool('lookup_result', {candidate_number: '12345'}, c);
  assert.equal(out.found, true);
  assert.match(String(out.spoken_summary), /مريم سيدي/);
  assert.match(String(out.spoken_summary), /15 فاصلة 42/);
});

test('lookup_result: not found, invalid input, and the per-call limit', async () => {
  const c = ctx('fr');
  assert.equal((await runTool('lookup_result', {candidate_number: '99999'}, c)).found, false);
  assert.equal((await runTool('lookup_result', {}, c)).error, 'invalid_number');
  for (const n of ['11111', '22222']) await runTool('lookup_result', {candidate_number: n}, c);
  assert.equal(c.lookups, MAX_LOOKUPS);
  assert.equal((await runTool('lookup_result', {candidate_number: '34567'}, c)).error, 'lookup_limit');
});

test('find_programs: only same-série programmes, with a caution', async () => {
  const c = ctx('fr');
  assert.equal((await runTool('find_programs', {}, c)).error, 'no_result');
  await runTool('lookup_result', {candidate_number: '12345'}, c); // SN, 15.42
  const out = await runTool('find_programs', {}, c);
  const programs = out.programs as {programme: string; status: string}[];
  assert.ok(programs.length > 0);
  assert.ok(programs.some((p) => p.programme === 'Médecine' && p.status === 'within_reach'));
  assert.ok(!programs.some((p) => p.programme === 'Droit')); // Droit only has LM/LO references
  assert.match(String(out.caution), /not a promise/);
});

test('call: keypad digits then # reach the agent, and its words stream to the relay', async () => {
  const sent: Record<string, unknown>[] = [];
  const heard: string[] = [];
  const fake: Brain = {
    async turn(text, speak) {
      heard.push(text);
      speak('مرحبا ', false);
      speak('بك', false);
      speak('', true);
    },
  };
  const s = new CallSession((m) => sent.push(m), new DemoSource(), new Orientation(), quiet, () => fake);
  await s.handle({type: 'setup', callSid: 'CA1', customParameters: {edition: 'bac-2026'}});
  for (const d of ['1', '2', '3', '4', '5', '#']) await s.handle({type: 'dtmf', digit: d});
  assert.deepEqual(heard, ['(typed on the keypad) 12345']);
  const tokens = sent.filter((m) => m.type === 'text');
  assert.equal(tokens.map((m) => m.token).join(''), 'مرحبا بك');
  assert.equal(tokens.at(-1)?.last, true);
});

test('call: * switches to French, and an interrupt stops the answer being spoken', async () => {
  const sent: Record<string, unknown>[] = [];
  let release!: () => void;
  const fake: Brain = {
    async turn(_text, speak, signal) {
      speak('Bonjour', false);
      await new Promise<void>((r) => (release = r));
      if (!signal?.aborted) speak(' et la suite', true);
    },
  };
  const s = new CallSession((m) => sent.push(m), new DemoSource(), new Orientation(), quiet, () => fake);
  await s.handle({type: 'dtmf', digit: '*'});
  assert.equal(s.ctx.lang, 'fr');
  assert.ok(sent.some((m) => m.type === 'language' && m.ttsLanguage === 'fr-FR'));
  const turn = s.handle({type: 'prompt', voicePrompt: 'mon numéro est 12345', last: true});
  await s.handle({type: 'interrupt'});
  release();
  await turn;
  const tokens = sent.filter((m) => m.type === 'text').map((m) => m.token);
  assert.ok(tokens.includes('Bonjour'));
  assert.ok(!tokens.includes(' et la suite'));
});

test('Twilio signature: accepts the right one, rejects a forged one', () => {
  const url = 'https://example.com/voice';
  const params = {CallSid: 'CA123', From: '+15551234567', To: '+15557654321'};
  const sig = twilioSignature('secret', url, params);
  assert.equal(validTwilioRequest('secret', sig, url, params), true);
  assert.equal(validTwilioRequest('secret', 'AAAA', url, params), false);
  assert.equal(validTwilioRequest('secret', undefined, url, params), false);
});
