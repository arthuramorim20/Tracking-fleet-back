import { env } from "./lib/env.js";
import { prisma } from "./lib/prisma.js";
import { getIngestionChannel, getRealtimeChannel, REALTIME_EXCHANGE, REALTIME_ROUTING_KEY } from "./lib/rabbitmq.js";
import { detectGeofenceTransitions } from "./services/geofenceDetectionService.js";
import type { RealtimeEnvelope } from "./types/realtime.js";

interface IncomingPingMessage {
  vehicleId: string;
  lat: number;
  lng: number;
  speedKmh: number | null;
  heading: number | null;
  recordedAt: string;
}

async function main() {
  const ingestionChannel = await getIngestionChannel();
  const realtimeChannel = await getRealtimeChannel();

  function publishRealtimeEvent(envelope: RealtimeEnvelope) {
    realtimeChannel.publish(REALTIME_EXCHANGE, REALTIME_ROUTING_KEY, Buffer.from(JSON.stringify(envelope)), {
      contentType: "application/json",
    });
  }

  console.log(`[worker] consuming from queue "${env.RABBITMQ_QUEUE}"`);

  await ingestionChannel.consume(
    env.RABBITMQ_QUEUE,
    async (msg) => {
      if (!msg) return;

      try {
        const data = JSON.parse(msg.content.toString()) as IncomingPingMessage;
        const recordedAt = new Date(data.recordedAt);

        const ping = await prisma.locationPing.create({
          data: {
            vehicleId: data.vehicleId,
            lat: data.lat,
            lng: data.lng,
            speedKmh: data.speedKmh,
            heading: data.heading,
            recordedAt,
          },
        });

        publishRealtimeEvent({
          event: "vehicle:position",
          payload: {
            vehicleId: ping.vehicleId,
            lat: ping.lat,
            lng: ping.lng,
            speedKmh: ping.speedKmh,
            heading: ping.heading,
            recordedAt: ping.recordedAt.toISOString(),
          },
        });

        const geofenceEvents = await detectGeofenceTransitions(data.vehicleId, { lat: data.lat, lng: data.lng }, recordedAt);
        for (const geofenceEvent of geofenceEvents) {
          publishRealtimeEvent({ event: "geofence:event", payload: geofenceEvent });
          console.log(
            `[worker] geofence ${geofenceEvent.type} — vehicle ${geofenceEvent.vehicleId} ${geofenceEvent.type === "ENTER" ? "entered" : "exited"} "${geofenceEvent.geofenceName}"`,
          );
        }

        ingestionChannel.ack(msg);
      } catch (err) {
        console.error("[worker] failed to process ping:", err);
        ingestionChannel.nack(msg, false, false);
      }
    },
    { noAck: false },
  );
}

main().catch((err) => {
  console.error("[worker] failed to start:", err);
  process.exit(1);
});
