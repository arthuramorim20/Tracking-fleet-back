import { createServer } from "node:http";
import { createApp } from "./app.js";
import { env } from "./lib/env.js";
import { initSocketServer, FLEET_ROOM, vehicleRoom } from "./lib/socket.js";
import { getRealtimeChannel } from "./lib/rabbitmq.js";
import type { RealtimeEnvelope } from "./types/realtime.js";

async function main() {
  const app = createApp();
  const httpServer = createServer(app);
  const io = initSocketServer(httpServer);

  // Relays worker-originated events onto socket.io. See rabbitmq.ts for why
  // this hop exists instead of the worker holding its own socket.io server.
  const realtimeChannel = await getRealtimeChannel();
  await realtimeChannel.consume(
    "realtime.events.api-relay",
    (msg) => {
      if (!msg) return;
      const envelope = JSON.parse(msg.content.toString()) as RealtimeEnvelope;

      io.to(FLEET_ROOM).emit(envelope.event, envelope.payload);
      if ("vehicleId" in envelope.payload) {
        io.to(vehicleRoom(envelope.payload.vehicleId)).emit(envelope.event, envelope.payload);
      }

      realtimeChannel.ack(msg);
    },
    { noAck: false },
  );

  httpServer.listen(env.PORT, () => {
    console.log(`[api] listening on http://localhost:${env.PORT}`);
  });
}

main().catch((err) => {
  console.error("[api] failed to start:", err);
  process.exit(1);
});
