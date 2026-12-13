# Build plan to the deadline

Deadline: Jan 25, 2027, 5:00 PM Pacific = Jan 26, 1:00 AM Nouakchott. Plan to submit Jan 24.
Codegeist comes first until Dec 22, so this plan starts Dec 23.

## Before Dec 23 (yours)

- Finish the Didit ID check for the $25 Twilio credit (no codes are sent Dec 23 to Jan 4).
- Decide whether to upgrade the Twilio account yourself before the credit arrives (ConversationRelay is not on trial accounts).

## Week 1, Dec 23 to Dec 29: first real call

- Twilio account upgraded, AI/ML addendum accepted, a US number bought.
- Deploy this repo (ngrok first, then Fly.io), call it, hear the greeting.
- Spike 1: Agent Connect vs ConversationRelay. Keep one.
- Spike 2: Arabic speech: Deepgram vs Google, `ar-SA` vs `ar`; three Arabic voices. Pick by ear.
- Measure time to first word. Try Haiku 5.5 if Opus is too slow.

## Week 2, Dec 30 to Jan 5: the counselor works end to end

- All four demo candidates work by voice and by keypad, in Arabic and French.
- Interruptions feel natural; hang-up after goodbye.
- Tune the system prompt on 20 recorded test calls.

## Week 3, Jan 6 to Jan 12: real data and always-on

- Check Najahi's live result file paths; switch a private test line to `DATA_SOURCE=najahi`.
- Decide on the real orientation snapshot.
- Always-on hosting; signature check on; `LIVE_TOKEN` set.

## Week 4, Jan 13 to Jan 19: real users

- Five students or parents call it, including Hassaniya speakers. Fix what they stumble on.
- Stretch: WhatsApp follow-up through Agent Connect.

## Week 5, Jan 20 to Jan 25: submission

- Claim the $25 code by Jan 22 noon Pacific if not done.
- Record the video (under 3 minutes): one success call, one complementary-session call, one fail call with next steps, live screen beside it.
- Devpost write-up in English, judge test sheet, number checked daily until Feb 16.
- Freeze code Jan 24.
