import Anthropic from '@anthropic-ai/sdk';
import type {Lang, ResultRecord} from '../najahi/types.ts';

const client = new Anthropic(); // reads ANTHROPIC_API_KEY
const model = process.env.CLAUDE_MODEL ?? 'claude-opus-5-5';

const system = (lang: Lang) => `You are Najahi's phone assistant in Mauritania. The caller just heard their national exam result.
Answer in ${lang === 'ar' ? 'Modern Standard Arabic' : 'French'}, in at most two short spoken sentences.
No lists, no markdown, no emoji: everything you write is read aloud on a phone call.
Use only the result data given and general facts about Mauritanian exams (Bac, BEPC, Concours, session complémentaire).
If you do not know, say so and suggest najahi.hululsoft.mr. Never invent grades, ranks or dates.`;

/** One follow-up question about the caller's result. Returns text to speak. */
export async function answerFollowUp(question: string, lang: Lang, result: ResultRecord | null): Promise<string> {
  // Server-side fallbacks: if a safety classifier declines on this model,
  // the API retries on a fallback model it picks by category.
  const response = await client.beta.messages.create({
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    model,
    max_tokens: 1024,
    output_config: {effort: 'low'}, // phone line: keep the wait short
    system: system(lang),
    messages: [
      {
        role: 'user',
        content: `Caller's result (JSON, official public fields): ${JSON.stringify(result)}\n\nCaller asks: ${question}`,
      },
    ],
  });
  if (response.stop_reason === 'refusal') {
    return lang === 'ar' ? 'لا أستطيع الإجابة عن هذا السؤال.' : 'Je ne peux pas répondre à cette question.';
  }
  return response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join(' ')
    .trim();
}
