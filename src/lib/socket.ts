import { Server as SocketIOServer } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { verifyAuthToken } from "./jwt.js";
import { env } from "./env.js";

export const FLEET_ROOM = "fleet";
export const vehicleRoom = (vehicleId: string): string => `vehicle:${vehicleId}`;

let io: SocketIOServer | undefined;

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: { origin: env.CORS_ORIGIN },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) {
      next(new Error("Token de acesso ausente"));
      return;
    }

    try {
      socket.data.user = verifyAuthToken(token);
      next();
    } catch {
      next(new Error("Token de acesso inválido"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(FLEET_ROOM);

    socket.on("vehicle:subscribe", (vehicleId: string) => {
      socket.join(vehicleRoom(vehicleId));
    });

    socket.on("vehicle:unsubscribe", (vehicleId: string) => {
      socket.leave(vehicleRoom(vehicleId));
    });
  });

  return io;
}

export function getSocketServer(): SocketIOServer {
  if (!io) throw new Error("Socket.io server was not initialized yet");
  return io;
}
