import {EventEmitter} from 'node:events';

/**
 * Live call screen for the demo video and judges: what the caller said, what the agent said, which tools ran.
 * Behind LIVE_TOKEN, because a call can carry a student's name and result.
 */
export type LiveEvent = {callSid: string; kind: 'call' | 'caller' | 'agent' | 'tool'; text: string; at?: string};

class LiveBus extends EventEmitter {
  emit(e: LiveEvent): boolean;
  emit(name: string | symbol, ...args: unknown[]): boolean;
  emit(a: LiveEvent | string | symbol, ...rest: unknown[]): boolean {
    if (typeof a === 'object') return super.emit('event', {...a, at: new Date().toISOString()});
    return super.emit(a, ...rest);
  }
}
export const live = new LiveBus();
live.setMaxListeners(50);

export const livePage = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Najahi Voice: live call</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#0f172a;color:#e2e8f0}
header{padding:16px 24px;border-bottom:1px solid #1e293b;font-weight:600}
main{max-width:820px;margin:0 auto;padding:16px 24px}
.row{margin:10px 0;padding:10px 14px;border-radius:12px;unicode-bidi:plaintext}
.caller{background:#1e293b}.agent{background:#064e3b}.tool{background:transparent;color:#94a3b8;font:13px ui-monospace,monospace}
.call{color:#fbbf24;font-size:13px}.who{font-size:12px;color:#94a3b8;display:block}
</style></head><body>
<header>Najahi Voice: live call</header><main id="log"></main>
<script>
const log=document.getElementById('log');
const es=new EventSource('/live/events'+location.search);
const who={caller:'Caller',agent:'Najahi',tool:'Tool',call:''};
es.onmessage=(m)=>{const e=JSON.parse(m.data);const d=document.createElement('div');d.className='row '+e.kind;
const w=document.createElement('span');w.className='who';w.textContent=who[e.kind];const t=document.createElement('div');t.dir='auto';t.textContent=e.text;
d.append(w,t);log.append(d);d.scrollIntoView({behavior:'smooth'});};
</script></body></html>`;
