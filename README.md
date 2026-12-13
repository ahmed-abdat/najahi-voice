# Najahi Voice

Call a phone number, type your candidate number on the keypad, and hear your national exam result (Bac, BEPC, Concours) in Arabic or French. Then ask a follow-up question out loud.

Built for the Twilio Voice AI Hackathon (Track 1, Voice AI Agent) on Twilio ConversationRelay, with Claude answering follow-up questions.

## How it works

```
Caller ──phone──> Twilio number ──POST /voice──> this server returns TwiML
                       │
                       └── ConversationRelay (speech to text, text to speech)
                                 │  WebSocket /relay
                                 ▼
                          CallSession (src/session.ts)
                           ├─ keypad: 1 = Arabic, 2 = French, digits + # = candidate number
                           ├─ result lookup: demo data or Najahi's public result files
                           └─ spoken questions after the result: Claude (src/agent/claude.ts)
```

- The keypad handles language and candidate number, because digits are the most reliable input on a phone line.
- Speech is used only after the result, for questions like "what does sessionnaire mean?".
- Results come from `DATA_SOURCE=demo` (synthetic candidates in `data/demo/`) or `DATA_SOURCE=najahi` (Najahi's public, sharded JSON result files). Only official public fields are read.

## Run it locally

Requirements: Node 22, a Twilio account upgraded from trial (ConversationRelay is not available on trial accounts), the Predictive and Generative AI/ML Features Addendum accepted in the Twilio Console, a Twilio phone number, and an Anthropic API key.

```bash
npm install
cp .env.example .env    # fill in PUBLIC_URL, ANTHROPIC_API_KEY, TWILIO_AUTH_TOKEN
npm test                # keypad flow tests, no keys needed
npm run dev             # starts on PORT (default 8080)
ngrok http 8080         # copy the https URL into PUBLIC_URL and restart
```

In the Twilio Console, set the phone number's "A call comes in" webhook to `POST https://<PUBLIC_URL>/voice`.

Demo candidate numbers: `12345`, `23456`, `34567`, `45678`. Any other number is "not found".

## Configuration

| Variable | Meaning |
| --- | --- |
| `PUBLIC_URL` | Public https base URL of this server (used for the wss relay URL) |
| `PORT` | Port to listen on |
| `DATA_SOURCE` | `demo` or `najahi` |
| `NAJAHI_DATA_BASE` | Base URL of Najahi's public result files |
| `DEFAULT_EDITION` | Exam edition, for example `bac-2026` |
| `ANTHROPIC_API_KEY` | Claude API key |
| `CLAUDE_MODEL` | Defaults to `claude-opus-5-5` |
| `TWILIO_AUTH_TOKEN` | Used to verify Twilio's request signature (to do) |

Claude calls use server-side fallbacks (`server-side-fallback-2026-07-01`): if a request is declined, the API retries it on a fallback model.

## Status

Starter. To do: verify the `X-Twilio-Signature` header, confirm Najahi's live file paths, stream Claude tokens to cut wait time, test Arabic voices.

## License

MIT
