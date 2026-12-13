import Fastify from 'fastify';
import formbody from '@fastify/formbody';
import websocket from '@fastify/websocket';
import {makeSource} from './najahi/source.ts';
import {CallSession} from './session.ts';
import {relayTwiml} from './twiml.ts';

const app = Fastify({logger: true});
await app.register(formbody);
await app.register(websocket);

const source = makeSource();
const publicUrl = process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 8080}`;

app.get('/health', async () => ({ok: true}));

// Twilio number -> "A call comes in" webhook (POST) points here.
// TODO day 3: verify X-Twilio-Signature with TWILIO_AUTH_TOKEN before answering.
app.post('/voice', async (_req, reply) => {
  reply.type('text/xml').send(relayTwiml(publicUrl, process.env.DEFAULT_EDITION ?? 'bac-2026'));
});

app.register(async (scope) => {
  scope.get('/relay', {websocket: true}, (socket) => {
    const session = new CallSession((m) => socket.send(JSON.stringify(m)), source, app.log);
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
