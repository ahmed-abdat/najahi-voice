import Fastify from 'fastify';
import formbody from '@fastify/formbody';
import websocket from '@fastify/websocket';
import {live, livePage, type LiveEvent} from './live.ts';
import {Orientation} from './najahi/orientation.ts';
import {makeSource} from './najahi/source.ts';
import {CallSession} from './session.ts';
import {relayTwiml} from './twiml.ts';
import {validTwilioRequest} from './twilio-signature.ts';

const app = Fastify({logger: true});
await app.register(formbody);
await app.register(websocket);

const source = makeSource();
const orientation = new Orientation();
const publicUrl = (process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 8080}`).replace(/\/$/, '');
const authToken = process.env.TWILIO_AUTH_TOKEN;
const liveToken = process.env.LIVE_TOKEN;

app.get('/health', async () => ({ok: true}));

// Twilio number -> "A call comes in" webhook (POST) points here.
app.post('/voice', async (req, reply) => {
  if (authToken) {
    const ok = validTwilioRequest(
      authToken,
      req.headers['x-twilio-signature'] as string | undefined,
      publicUrl + req.url,
      (req.body ?? {}) as Record<string, string>,
    );
    if (!ok) return reply.code(403).send('bad signature');
  } else {
    app.log.warn('TWILIO_AUTH_TOKEN not set: skipping signature check (local dev only)');
  }
  reply.type('text/xml').send(relayTwiml(publicUrl, process.env.DEFAULT_EDITION ?? 'bac-2026'));
});

// Live call screen, for the demo video. Off unless LIVE_TOKEN is set; open /live?token=...
const allowed = (q: unknown) => !!liveToken && (q as {token?: string})?.token === liveToken;
app.get('/live', async (req, reply) => {
  if (!allowed(req.query)) return reply.code(404).send();
  reply.type('text/html').send(livePage);
});
app.get('/live/events', (req, reply) => {
  if (!allowed(req.query)) return reply.code(404).send();
  reply.hijack();
  reply.raw.writeHead(200, {'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive'});
  const onEvent = (e: LiveEvent) => reply.raw.write(`data: ${JSON.stringify(e)}\n\n`);
  live.on('event', onEvent);
  req.raw.on('close', () => live.off('event', onEvent));
});

app.register(async (scope) => {
  scope.get('/relay', {websocket: true}, (socket) => {
    const session = new CallSession((m) => socket.send(JSON.stringify(m)), source, orientation, app.log);
    socket.on('message', async (raw: Buffer) => {
      try {
        await session.handle(JSON.parse(raw.toString()));
      } catch (e) {
        app.log.error(e, 'bad relay message');
      }
    });
  });
});

await app.listen({port: Number(process.env.PORT ?? 8080), host: '0.0.0.0'});
