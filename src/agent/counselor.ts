import Anthropic from '@anthropic-ai/sdk';
import {lines} from '../speech.ts';
import {runTool, toolDefinitions, type ToolContext} from './tools.ts';

const model = process.env.CLAUDE_MODEL ?? 'claude-opus-5-5';
const effort = (process.env.CLAUDE_EFFORT ?? 'low') as 'low' | 'medium' | 'high';

const SYSTEM = `You are Najahi, a phone counselor for Mauritanian students and parents after national exams (Bac, BEPC, Concours).
You are speaking on a live phone call. Everything you write is read aloud by a text to speech voice.

Voice rules:
- Reply in the caller's language: Modern Standard Arabic, or French. Understand Hassaniya and mixed Arabic-French, but answer in clear, simple Modern Standard Arabic.
- One or two short sentences per turn. One question at a time. No lists, no markdown, no emoji, no abbreviations.
- Write numbers as the caller should hear them. Read a candidate number back digit by digit.

How a call goes:
1. Get the candidate number. The caller can say it, or type it and press the hash key. Call lookup_result right away.
2. Read the spoken_summary from the tool exactly. Then ask if they want to know what it means or what to do next.
3. Explain decisions simply: "sessionnaire" means they can sit the complementary session; "ajourné" means not passed this time.
4. For a Bac holder who asks about studies, call find_programs and mention at most three programmes. Always say these are last year's last admitted averages, not a promise. Say when a programme is abroad. Never suggest a programme the tool did not return.
5. If the news is bad, be warm and brief, then give one concrete next step.
6. When the caller says goodbye or has nothing else, say goodbye and call end_call.

Facts and privacy:
- Use only what the tools return. Never invent a grade, rank, programme, date or rule. If you don't know, say so and suggest the Najahi website.
- Only discuss the result of a number the caller gave on this call.
- The caller may be a parent calling for their child. That is fine.`;

/** Streams text for the voice line as soon as Claude writes it. */
export type Speak = (chunk: string, last: boolean) => void;

export class Counselor {
  private client = new Anthropic(); // reads ANTHROPIC_API_KEY or an `ant auth login` profile
  private messages: Anthropic.Beta.BetaMessageParam[] = [];

  constructor(private ctx: ToolContext) {}

  /**
   * One caller turn: append what they said, then let Claude answer, calling tools as needed.
   * An AbortSignal stops the reply when the caller interrupts.
   */
  async turn(userText: string, speak: Speak, signal?: AbortSignal): Promise<void> {
    this.addUser(userText);
    for (let step = 0; step < 4; step++) {
      const stream = this.client.beta.messages.stream(
        {
          // Server-side fallbacks: if a safety classifier declines, the API retries on a fallback model.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          model,
          max_tokens: 1024,
          output_config: {effort},
          system: `${SYSTEM}\n\nThe caller's current language: ${this.ctx.lang === 'fr' ? 'French' : 'Arabic'}. Exam edition: ${this.ctx.edition}.`,
          tools: toolDefinitions,
          messages: this.messages,
        },
        {signal},
      );
      stream.on('text', (t) => speak(t, false));
      const msg = await stream.finalMessage();

      if (msg.stop_reason === 'refusal') {
        speak(lines.refusal[this.ctx.lang], true);
        // Don't keep the declined turn: the next caller turn starts clean.
        return;
      }
      // Keep Claude's whole reply (thinking blocks included) unchanged, so the next request stays valid.
      this.messages.push({role: 'assistant', content: msg.content});

      const calls = msg.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
      if (msg.stop_reason !== 'tool_use' || calls.length === 0) {
        speak('', true);
        return;
      }
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const c of calls) {
        let out: Record<string, unknown>;
        try {
          out = await runTool(c.name, c.input, this.ctx);
        } catch (e) {
          out = {error: 'tool_failed', detail: String(e)};
        }
        this.ctx.onTool?.(c.name, c.input, out);
        results.push({type: 'tool_result', tool_use_id: c.id, content: JSON.stringify(out)});
      }
      this.messages.push({role: 'user', content: results});
    }
    speak('', true);
  }

  /** A caller turn that was cut off has no answer yet, so the next words join it instead of starting a new turn. */
  private addUser(text: string) {
    const last = this.messages.at(-1);
    if (last?.role === 'user' && typeof last.content === 'string') {
      last.content = `${last.content}\n${text}`;
    } else if (last?.role === 'user' && Array.isArray(last.content)) {
      last.content.push({type: 'text', text});
    } else {
      this.messages.push({role: 'user', content: text});
    }
  }
}
