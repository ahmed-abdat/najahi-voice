# Judge review (Dec 13, 2026)

A hard look at Najahi Voice as a Twilio judge would score it, against an expected field of a few hundred Track 1 entries. The five criteria count equally. Scores are out of 10 and are our own estimates.

## Verdict: adjust, don't pivot

The first version (keypad menu, Claude only for follow-up questions) read as a classic results hotline with AI on top. The idea is strong (real users, real moment of need, languages big models rarely serve on the phone), so we keep it and change how it is built: a speech-first counselor agent with tools, the keypad as a fallback, interruptions, streaming, and a live call screen for the video.

| Criterion | Keypad version | Counselor version | What moved it |
| --- | --- | --- | --- |
| Technological implementation | 5 | 8 | Agent with tools, token streaming, interruption handling, signature checks |
| Design | 5 | 7 | Natural turn-taking, read-back of numbers, keypad fallback, warm bad-news path |
| Potential impact | 7 | 8 | Parents who don't read, any phone, guidance after the result, not only the grade |
| Innovation / idea | 4 | 7 | Arabic, Hassaniya and French counselor; results plus orientation in one call |
| Presentation | 6 | 8 | Live transcript screen; three short calls (success, complementary session, fail) |
| **Total** | **27** | **38** | |

38 out of 50 is a realistic shot at an honorable mention ($1,500), and a top 3 Track 1 place needs the Arabic voice quality to be clearly good in the video.

## What the field will look like

Most entries will be English support bots, appointment bookers and sales callers built from the starter kits. Judges have seen many. What stands out: a real community, a language the defaults handle badly, and a call that changes what someone does next. Najahi has all three. The risk is execution: a slow or robotic Arabic voice loses Design and Presentation points fast.

## Build choices, challenged

| Choice | Decision | Why |
| --- | --- | --- |
| Twilio transport | ConversationRelay now; spike Agent Connect on day 1 | Agent Connect is Twilio's "recommended" path and adds memory and other channels, but it is new and has no Claude adapter. The agent code doesn't depend on the transport, so switching is cheap. |
| LLM | Claude Opus 5.5, effort low, streaming | Best judgment for a sensitive moment. Latency is the risk: measure first-word time on real calls; Haiku 5.5 is the faster option if needed (your call). |
| Speech to text | Deepgram nova-3 Arabic; compare with Google on day 1 | No provider supports Hassaniya. Mitigation: read numbers back, keypad always works. |
| Text to speech | ElevenLabs default; compare Arabic voices on day 1 | The voice is most of the Design score. Pick by ear with real users. |
| Results data | Najahi public files, read-only; demo data for judges | Judges can't know real candidate numbers, and the video must show no real student. |
| Orientation data | Official MESRS snapshot in the repo (Ahmed's decision, Dec 13) | Public programme data with no candidate data. Real figures make the guidance answer credible to judges. |
| UI | One plain HTML live page, no framework | The product is the phone call. The page exists for the video and judges only. |
| SMS summary | Stretch only | US numbers need A2P 10DLC registration to text judges, which takes days and can be refused. |
| WhatsApp follow-up | Stretch, through Agent Connect if the spike goes well | Nice for impact, not needed to score. |
| Hosting | Fly.io always-on or your own server | The number must answer until Feb 16, so no cold starts. |

## Alternatives considered

- CVite mock-interview line: crowded category, weaker impact story. Rejected.
- Track 2 game character: not your strength, no existing users. Rejected.

## What would still lose points

- First words taking more than about 2 seconds after the caller stops talking.
- An Arabic voice that mispronounces names.
- A demo video that explains instead of showing a real call.
