import {Counselor} from './agent/counselor.ts';
import type {ToolContext} from './agent/tools.ts';
import {live} from './live.ts';
import type {Orientation} from './najahi/orientation.ts';
import type {Lang, ResultSource} from './najahi/types.ts';
import {langCode, lines} from './speech.ts';

type Inbound =
  | {type: 'setup'; callSid: string; customParameters?: Record<string, string>}
  | {type: 'prompt'; voicePrompt: string; lang?: string; last?: boolean}
  | {type: 'dtmf'; digit: string}
  | {type: 'interrupt'; utteranceUntilInterrupt?: string}
  | {type: 'error'; description: string};

type Send = (msg: Record<string, unknown>) => void;
type Logger = {info: (...a: any[]) => void; error: (...a: any[]) => void};

/** The part of the agent a call needs. Tests pass a fake one, so they run without an API key. */
export interface Brain {
  turn(text: string, speak: (chunk: string, last: boolean) => void, signal?: AbortSignal): Promise<void>;
}

/**
 * One phone call on Twilio ConversationRelay.
 * Speech first: the caller just talks. The keypad is the fallback: digits then # send a candidate number,
 * and * switches between Arabic and French.
 */
export class CallSession {
  private callSid = '';
  private digits = '';
  private current: AbortController | null = null;
  private ending = false;
  readonly ctx: ToolContext;
  private brain: Brain;

  constructor(
    private send: Send,
    source: ResultSource,
    orientation: Orientation,
    private log: Logger = console,
    makeBrain: (ctx: ToolContext) => Brain = (ctx) => new Counselor(ctx),
  ) {
    this.ctx = {
      lang: 'ar',
      edition: process.env.DEFAULT_EDITION ?? 'bac-2026',
      source,
      orientation,
      lookups: 0,
      result: null,
      call: {setLanguage: (l) => this.setLanguage(l), endCall: () => (this.ending = true)},
      onTool: (name, input, out) =>
        live.emit({callSid: this.callSid, kind: 'tool', text: `${name} ${JSON.stringify(input)} -> ${JSON.stringify(out)}`}),
    };
    this.brain = makeBrain(this.ctx);
  }

  async handle(msg: Inbound) {
    switch (msg.type) {
      case 'setup':
        this.callSid = msg.callSid;
        if (msg.customParameters?.edition) this.ctx.edition = msg.customParameters.edition;
        this.log.info({callSid: msg.callSid, edition: this.ctx.edition}, 'call started');
        live.emit({callSid: this.callSid, kind: 'call', text: `call started (${this.ctx.edition})`});
        return;
      case 'prompt':
        if (msg.last === false || !msg.voicePrompt.trim()) return;
        return this.turn(msg.voicePrompt);
      case 'dtmf':
        return this.onDigit(msg.digit);
      case 'interrupt':
        // The caller talked over the answer: stop writing it. Their words arrive as the next prompt.
        this.current?.abort();
        return;
      case 'error':
        this.log.error({description: msg.description}, 'relay error');
        return;
    }
  }

  private async onDigit(d: string) {
    if (d === '*') return this.setLanguage(this.ctx.lang === 'ar' ? 'fr' : 'ar', true);
    if (d === '#') {
      const n = this.digits;
      this.digits = '';
      if (n) return this.turn(`(typed on the keypad) ${n}`);
      return;
    }
    if (/\d/.test(d)) this.digits += d;
  }

  private setLanguage(lang: Lang, announce = false) {
    this.ctx.lang = lang;
    const code = langCode(lang);
    this.send({type: 'language', ttsLanguage: code, transcriptionLanguage: code});
    if (announce) this.say(lines.languageSwitched[lang], true);
  }

  private say(chunk: string, last: boolean) {
    this.send({type: 'text', token: chunk, last, lang: langCode(this.ctx.lang)});
  }

  private async turn(text: string) {
    this.current?.abort(); // a new caller turn replaces an answer still being written
    const ctl = new AbortController();
    this.current = ctl;
    live.emit({callSid: this.callSid, kind: 'caller', text});
    let said = '';
    try {
      await this.brain.turn(
        text,
        (chunk, last) => {
          if (ctl.signal.aborted) return;
          said += chunk;
          this.say(chunk, last);
        },
        ctl.signal,
      );
    } catch (e) {
      if (ctl.signal.aborted) return;
      this.log.error(e, 'agent failed');
      this.say(lines.sorry[this.ctx.lang], true);
    } finally {
      if (this.current === ctl) this.current = null;
      if (said) live.emit({callSid: this.callSid, kind: 'agent', text: said});
    }
    if (this.ending && !ctl.signal.aborted) {
      // Let the voice finish the goodbye before hanging up.
      setTimeout(() => this.send({type: 'end'}), Number(process.env.END_DELAY_MS ?? 3000));
    }
  }
}
