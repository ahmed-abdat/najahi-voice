import {answerFollowUp} from './agent/claude.ts';
import {digitsFromSpeech} from './najahi/normalize.ts';
import type {Lang, ResultRecord, ResultSource} from './najahi/types.ts';
import {lines, speakResult} from './speech.ts';

type Inbound =
  | {type: 'setup'; callSid: string; customParameters?: Record<string, string>}
  | {type: 'prompt'; voicePrompt: string; lang?: string; last?: boolean}
  | {type: 'dtmf'; digit: string}
  | {type: 'interrupt'; utteranceUntilInterrupt?: string}
  | {type: 'error'; description: string};

type Send = (msg: Record<string, unknown>) => void;

/** One phone call. Keypad does the exact part (language, candidate number); speech and Claude do the rest. */
type Logger = {info: (...a: any[]) => void; error: (...a: any[]) => void};

export class CallSession {
  private lang: Lang | null = null;
  private edition = process.env.DEFAULT_EDITION ?? 'bac-2026';
  private digits = '';
  private result: ResultRecord | null = null;
  private busy = false;

  constructor(private send: Send, private source: ResultSource, private log: Logger = console) {}

  private say(text: string) {
    this.send({type: 'text', token: text, last: true, lang: this.lang === 'fr' ? 'fr-FR' : undefined});
  }

  private setLang(lang: Lang) {
    this.lang = lang;
    const code = lang === 'ar' ? process.env.AR_LANG_CODE ?? 'ar-SA' : 'fr-FR';
    this.send({type: 'language', ttsLanguage: code, transcriptionLanguage: code});
    this.say(lines.askNumber[lang]);
  }

  async handle(msg: Inbound) {
    switch (msg.type) {
      case 'setup':
        if (msg.customParameters?.edition) this.edition = msg.customParameters.edition;
        this.log.info({callSid: msg.callSid, edition: this.edition}, 'call started');
        return;
      case 'dtmf':
        return this.onDigit(msg.digit);
      case 'prompt':
        return this.onSpeech(msg.voicePrompt, msg.lang);
      case 'error':
        this.log.error({description: msg.description}, 'relay error');
        return;
      default:
        return; // interrupt: nothing to undo, answers are one-shot
    }
  }

  private async onDigit(d: string) {
    if (!this.lang) {
      if (d === '1') return this.setLang('ar');
      if (d === '2') return this.setLang('fr');
      return this.say(lines.chooseLanguage);
    }
    if (d === '*') {
      this.digits = '';
      this.result = null;
      return this.say(lines.askNumber[this.lang]);
    }
    if (d === '#') {
      const n = this.digits;
      this.digits = '';
      return this.lookup(n);
    }
    if (/\d/.test(d)) this.digits += d;
  }

  private async onSpeech(text: string, sttLang?: string) {
    if (!text.trim() || this.busy) return;
    if (!this.lang) this.lang = sttLang?.startsWith('fr') ? 'fr' : 'ar';
    // Before a result is found, spoken digits count as the candidate number.
    if (!this.result) {
      const n = digitsFromSpeech(text);
      if (n) return this.lookup(n);
      return this.say(lines.askNumber[this.lang]);
    }
    this.busy = true;
    try {
      this.say(await answerFollowUp(text, this.lang, this.result));
    } catch (e) {
      this.log.error(e, 'claude failed');
      this.say(lines.followUp[this.lang]);
    } finally {
      this.busy = false;
    }
  }

  private async lookup(n: string) {
    const lang = this.lang ?? 'ar';
    try {
      const r = await this.source.lookup(this.edition, n);
      if (!r) return this.say(lines.notFound[lang]);
      this.result = r;
      this.say(`${speakResult(r, lang)} ${lines.followUp[lang]}`);
    } catch (e) {
      this.log.error(e, 'lookup failed');
      this.say(lines.dataError[lang]);
    }
  }
}
