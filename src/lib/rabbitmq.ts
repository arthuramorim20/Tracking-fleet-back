import amqplib, { type ChannelModel, type Channel } from "amqplib";
import { env } from "./env.js";

let connection: ChannelModel | undefined;
let channel: Channel | undefined;

/**
 * Two independent exchanges, each with a single direction of travel:
 *
 * 1. `RABBITMQ_EXCHANGE` ("vehicle.locations"): API -> worker. The API only
 *    ever publishes here; the worker only ever consumes. This is what lets
 *    POST /pings return instantly even if Postgres or the worker is briefly
 *    slow or down — the message sits safely in RabbitMQ until processed.
 * 2. `REALTIME_EXCHANGE` ("realtime.events"): worker -> API. The worker is
 *    the process that knows about new positions and geofence transitions,
 *    but the socket.io server (and the browsers connected to it) lives in
 *    the API process. Rather than introduce Redis just to share state
 *    across processes, we reuse the RabbitMQ connection we already depend
 *    on as the relay: the worker publishes a small "please broadcast this"
 *    message, and the API's relay consumer re-emits it over socket.io.
 */
export const LOCATION_ROUTING_KEY = "ping.created";
export const REALTIME_EXCHANGE = "realtime.events";
export const REALTIME_QUEUE = "realtime.events.api-relay";
export const REALTIME_ROUTING_KEY = "event.emit";

async function ensureChannel(): Promise<Channel> {
  if (channel) return channel;

  connection = await amqplib.connect(env.RABBITMQ_URL);
  channel = await connection.createChannel();

  connection.on("error", (err) => {
    console.error("[rabbitmq] connection error:", err.message);
  });

  return channel;
}

export async function getIngestionChannel(): Promise<Channel> {
  const ch = await ensureChannel();
  await ch.assertExchange(env.RABBITMQ_EXCHANGE, "topic", { durable: true });
  await ch.assertQueue(env.RABBITMQ_QUEUE, { durable: true });
  await ch.bindQueue(env.RABBITMQ_QUEUE, env.RABBITMQ_EXCHANGE, LOCATION_ROUTING_KEY);
  return ch;
}

export async function getRealtimeChannel(): Promise<Channel> {
  const ch = await ensureChannel();
  await ch.assertExchange(REALTIME_EXCHANGE, "topic", { durable: true });
  await ch.assertQueue(REALTIME_QUEUE, { durable: true });
  await ch.bindQueue(REALTIME_QUEUE, REALTIME_EXCHANGE, REALTIME_ROUTING_KEY);
  return ch;
}

export async function closeRabbitConnection(): Promise<void> {
  await channel?.close();
  await connection?.close();
}
