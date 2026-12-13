import type Anthropic from '@anthropic-ai/sdk';
import {normNumber} from '../najahi/normalize.ts';
import type {Orientation} from '../najahi/orientation.ts';
import type {Lang, ResultRecord, ResultSource} from '../najahi/types.ts';
import {speakResult} from '../speech.ts';

/** What a tool can ask the phone call to do besides answering. */
export type CallControl = {
  setLanguage(lang: Lang): void;
  endCall(): void;
};

/** Per-call state the tools share. */
export type ToolContext = {
  lang: Lang;
  edition: string;
  source: ResultSource;
  orientation: Orientation;
  call: CallControl;
  lookups: number;
  result: ResultRecord | null;
  /** Optional hook, for the live call screen. */
  onTool?: (name: string, input: unknown, output: Record<string, unknown>) => void;
};

/** At most this many different candidate numbers per call, so the line can't be used to scrape results. */
export const MAX_LOOKUPS = 3;

export const toolDefinitions: Anthropic.Beta.BetaTool[] = [
  {
    name: 'lookup_result',
    description:
      "Look up an exam result by candidate number. Call it as soon as the caller gives a number (spoken or typed). Returns the official public fields and a spoken_summary to read out as is.",
    input_schema: {
      type: 'object',
      properties: {candidate_number: {type: 'string', description: 'Digits only, as the caller gave them'}},
      required: ['candidate_number'],
    },
    eager_input_streaming: true,
  },
  {
    name: 'find_programs',
    description:
      "University programmes for the caller's Bac série and average, based on last year's last admitted averages. Use only after a Bac result was found, when the caller asks what they can study or what comes next.",
    input_schema: {type: 'object', properties: {}},
    eager_input_streaming: true,
  },
  {
    name: 'set_language',
    description: 'Switch the call to Arabic or French when the caller asks or clearly speaks the other language.',
    input_schema: {
      type: 'object',
      properties: {language: {type: 'string', enum: ['ar', 'fr']}},
      required: ['language'],
    },
    eager_input_streaming: true,
  },
  {
    name: 'end_call',
    description: 'Hang up after saying goodbye, when the caller is done.',
    input_schema: {type: 'object', properties: {}},
    eager_input_streaming: true,
  },
];

/** Runs one tool call. Inputs are validated here because streamed tool inputs can arrive incomplete. */
export async function runTool(name: string, input: unknown, ctx: ToolContext): Promise<Record<string, unknown>> {
  const args = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  switch (name) {
    case 'lookup_result': {
      const raw = typeof args.candidate_number === 'string' ? args.candidate_number : '';
      const n = normNumber(raw);
      if (!n) return {error: 'invalid_number', hint: 'Ask the caller to repeat the number or type it then press #.'};
      if (ctx.result?.n === n) return {result: ctx.result, spoken_summary: speakResult(ctx.result, ctx.lang)};
      if (ctx.lookups >= MAX_LOOKUPS) return {error: 'lookup_limit', hint: 'Too many numbers on one call. Suggest the Najahi website.'};
      ctx.lookups++;
      const r = await ctx.source.lookup(ctx.edition, n);
      if (!r) return {found: false, candidate_number: n};
      ctx.result = r;
      return {found: true, result: r, spoken_summary: speakResult(r, ctx.lang)};
    }
    case 'find_programs': {
      const r = ctx.result;
      if (!r?.s || r.m == null) return {error: 'no_result', hint: 'Find the Bac result first.'};
      if (r.d !== 'admis')
        return {
          error: 'not_admitted',
          decision: r.d,
          hint: 'Programmes need a passed Bac. Explain the next step for this decision first (complementary session, or retaking).',
        };
      const programs = await ctx.orientation.match(r.s, r.m, ctx.lang);
      return {
        serie: r.s,
        average: r.m,
        programs,
        caution: "Figures are last year's last admitted averages. They are not a promise of admission.",
      };
    }
    case 'set_language': {
      const lang = args.language === 'fr' ? 'fr' : args.language === 'ar' ? 'ar' : null;
      if (!lang) return {error: 'invalid_language'};
      ctx.lang = lang;
      ctx.call.setLanguage(lang);
      return {ok: true, language: lang};
    }
    case 'end_call':
      ctx.call.endCall();
      return {ok: true};
    default:
      return {error: 'unknown_tool'};
  }
}
