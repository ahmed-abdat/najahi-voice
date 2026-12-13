# Najahi Voice

**Call a number, say your candidate number, and a voice counselor tells you your exam result and what you can do next, in Arabic or French.**

Built for the Twilio Voice AI Hackathon (Track 1, Voice AI Agent) on Twilio ConversationRelay, with Claude running the conversation.

## Why

Every year, hundreds of thousands of Mauritanian students and parents check Bac, BEPC and Concours results. Many parents don't read French, many families share one basic phone, and the minutes after a result are when people most need someone to explain it: what "sessionnaire" means, whether the average opens medicine or computer science, what to do after a fail. [Najahi](https://najahi.hululsoft.mr) already serves results on the web. Najahi Voice puts a patient counselor on a phone line that works on any phone.

## What a call sounds like

1. "Welcome to Najahi. Say your candidate number, or type it and press hash. For French, press star."
2. The caller says "12345" (or types it). The agent reads the result: name, decision, average, rank in the wilaya.
3. The caller asks, in Arabic, Hassaniya or French: "What does that mean?", "Can I do medicine?", "What now?"
4. The agent explains, lists up to three programmes from last year's last admitted averages for the same série, and says plainly that this is not a promise.
5. Bad news gets a warm, short answer and one concrete next step. The caller can interrupt at any time.

## How it works

```
Caller ──phone──> Twilio number ──POST /voice (signature checked)──> TwiML
                      │
                      └── ConversationRelay: speech to text, text to speech, interruptions, keypad
                                │  WebSocket /relay
                                ▼
                        CallSession (src/session.ts)
                         ├─ speech: every caller turn goes to the agent
                         ├─ keypad fallback: digits + # = candidate number, * = Arabic/French
                         ├─ interrupt: stops the answer being written
                         └─ Counselor (src/agent/counselor.ts): Claude, streamed token by token
                               ├─ lookup_result   result by candidate number (max 3 per call)
                               ├─ find_programs   programmes for the same série and average
                               ├─ set_language    Arabic or French
                               └─ end_call        hang up after goodbye
                        Live call screen (/live): transcript and tool calls, for the demo video
```

- **Speech first, keypad as fallback.** Hassaniya numbers are hard for speech recognition, so the agent reads the number back, and the keypad always works.
- **Real programme data.** "What can I study?" uses the Ministry of Higher Education's public programme catalogue and last year's last admitted averages per Bac série (186 programmes, 234 references), the same data as Najahi's orientation page. See `data/orientation/SOURCE.md`.
- **Facts come only from tools.** The agent never invents a grade, rank or programme. Results are official public fields only (no national ID, no birth date).
- **Streaming.** Claude's text goes to the voice as it is written, so the caller hears the first words quickly.
- **Safety.** Twilio request signatures are verified, one call can look up at most 3 numbers, and Claude calls use server-side fallbacks (`server-side-fallback-2026-07-01`): if a safety classifier declines a request, the API retries it on a fallback model.

## Try it (judges)

Phone number: added before submission.

Demo candidate numbers (synthetic data, no real students):

| Number | Who | Result |
| --- | --- | --- |
| 12345 | Mariem Sidi, Bac SN | Admitted, 15.42 |
| 23456 | Ahmed Cheikh, Bac LM | Complementary session, 9.12 |
| 34567 | Fatimetou Mohamed, Bac M | Admitted, 17.80 |
| 45678 | Sidi Ely, Bac SN | Not passed, 6.40 |

Things to try: ask "what can I study?" after 12345, press star to switch to French, interrupt the agent mid-sentence, call about 45678 and ask "what now?".

## Run it locally

Requirements: Node 22, a Twilio account upgraded from trial (ConversationRelay is not on trial accounts) with the Predictive and Generative AI/ML Features Addendum accepted, a Twilio phone number, and Claude API access.

```bash
npm install
cp .env.example .env    # fill in PUBLIC_URL, ANTHROPIC_API_KEY, TWILIO_AUTH_TOKEN
npm test                # no keys needed: the agent is faked, tools run on demo data
npm run dev             # starts on PORT (default 8080)
ngrok http 8080         # put the https URL in PUBLIC_URL and restart
```

In the Twilio Console, set the number's "A call comes in" webhook to `POST https://<PUBLIC_URL>/voice`. Set `LIVE_TOKEN` and open `https://<PUBLIC_URL>/live?token=<LIVE_TOKEN>` to watch a call live.

## Configuration

| Variable | Meaning |
| --- | --- |
| `PUBLIC_URL` | Public https base URL (used for the wss relay URL and signature checks) |
| `PORT` | Port to listen on |
| `DATA_SOURCE` | `demo` (synthetic) or `najahi` (Najahi's public result files) |
| `NAJAHI_DATA_BASE` | Base URL of Najahi's public result files |
| `DEFAULT_EDITION` | Exam edition, for example `bac-2026` |
| `ORIENTATION_SNAPSHOT_PATH` | Programme data; empty uses `data/orientation/mesrs-2025.json` (official public data, see its SOURCE.md) |
| `ANTHROPIC_API_KEY` | Claude API key |
| `CLAUDE_MODEL` | Defaults to `claude-opus-5-5` |
| `CLAUDE_EFFORT` | Defaults to `low` (shorter thinking, faster replies on a phone line) |
| `AR_LANG_CODE` | Arabic speech code, default `ar-SA` |
| `TWILIO_AUTH_TOKEN` | Verifies Twilio's request signature. Required in production |
| `LIVE_TOKEN` | Turns on the live call screen at `/live?token=...` |

## Repo map

- `src/server.ts` HTTP + WebSocket server, signature check, live screen
- `src/session.ts` one phone call: speech, keypad, interruptions, hang-up
- `src/agent/counselor.ts` Claude conversation loop with streaming and tools
- `src/agent/tools.ts` tool definitions and validated tool execution
- `src/najahi/` result sources (demo, Najahi public files) and programme matching
- `src/speech.ts` spoken lines and how a result is read aloud
- `docs/PLAN.md` build plan to the Jan 25 deadline
- `docs/JUDGE_REVIEW.md` how a judge would score this, and why it is built this way

## License

MIT
