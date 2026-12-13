import {lines} from './speech.ts';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * TwiML that hands the call to Conversation Relay.
 * Arabic: Deepgram nova-3 (Arabic since Jan 2026) + ElevenLabs. French: Twilio's fr-FR defaults.
 * Day 1 spike: compare ar-SA vs ar (generic) vs Google STT, and pick the best Arabic voice.
 */
export function relayTwiml(publicUrl: string, edition: string): string {
  const wss = publicUrl.replace(/^http/, 'ws') + '/relay';
  const arCode = process.env.AR_LANG_CODE ?? 'ar-SA';
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <ConversationRelay url="${esc(wss)}" language="${arCode}" dtmfDetection="true" interruptible="any"
      welcomeGreeting="${esc(lines.chooseLanguage)}">
      <Language code="${arCode}" ttsProvider="ElevenLabs" transcriptionProvider="Deepgram" speechModel="nova-3-general" />
      <Language code="fr-FR" ttsProvider="ElevenLabs" transcriptionProvider="Deepgram" speechModel="nova-3-general" />
      <Parameter name="edition" value="${esc(edition)}" />
    </ConversationRelay>
  </Connect>
</Response>`;
}
