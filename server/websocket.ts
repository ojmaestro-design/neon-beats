import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";

type Room = {
  code: string;
  host: WebSocket;
  guest: WebSocket | null;
  hostShape: string;
  hostColor: string;
  guestShape: string | null;
  guestColor: string | null;
  hostProfile: { displayName: string; frame: string; badge: string };
  guestProfile: { displayName: string; frame: string; badge: string } | null;
  createdAt: number;
};

const rooms = new Map<string, Room>();

function generateCode(): string {
  let code: string;
  do { code = String(Math.floor(1000 + Math.random() * 9000)); }
  while (rooms.has(code));
  return code;
}

function send(ws: WebSocket, data: object) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}

function cleanup(code: string | null, role: "host" | "guest" | null) {
  if (!code) return;
  const room = rooms.get(code);
  if (!room) return;
  const other = role === "host" ? room.guest : room.host;
  if (other && other.readyState === WebSocket.OPEN) {
    send(other, { type: "peer-left" });
  }
  rooms.delete(code);
}

export function setupWebSocket(httpServer: Server) {
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  // Prune stale rooms every 5 min
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms) {
      if (now - room.createdAt > 30 * 60 * 1000) rooms.delete(code);
    }
  }, 5 * 60 * 1000);

  wss.on("connection", (ws) => {
    let myCode: string | null = null;
    let myRole: "host" | "guest" | null = null;

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());

        if (msg.type === "create") {
          const code = generateCode();
          myCode = code;
          myRole = "host";
          rooms.set(code, {
            code, host: ws, guest: null,
            hostShape: msg.shape ?? "square",
            hostColor: msg.color ?? "#00FFFF",
            guestShape: null, guestColor: null,
            hostProfile: msg.profile ?? { displayName: "PLAYER 1", frame: "neon", badge: "rookie" },
            guestProfile: null,
            createdAt: Date.now(),
          });
          send(ws, { type: "created", code });
        }

        else if (msg.type === "join") {
          const room = rooms.get(String(msg.code));
          if (!room) { send(ws, { type: "error", message: "Room not found" }); return; }
          if (room.guest) { send(ws, { type: "error", message: "Room is full" }); return; }
          myCode = String(msg.code);
          myRole = "guest";
          room.guest = ws;
          room.guestShape = msg.shape ?? "triangle";
          room.guestColor = msg.color ?? "#FF0055";
          room.guestProfile = msg.profile ?? { displayName: "PLAYER 2", frame: "neon", badge: "rookie" };
          const guestProfile = room.guestProfile ?? { displayName: "PLAYER 2", frame: "neon", badge: "rookie" };
          send(ws, { type: "joined", hostShape: room.hostShape, hostColor: room.hostColor, hostName: room.hostProfile.displayName, hostFrame: room.hostProfile.frame, hostBadge: room.hostProfile.badge });
          send(room.host, { type: "guest-joined", guestShape: room.guestShape, guestColor: room.guestColor, guestName: guestProfile.displayName, guestFrame: guestProfile.frame, guestBadge: guestProfile.badge });
        }

        else if (msg.type === "state") {
          if (!myCode || !myRole) return;
          const room = rooms.get(myCode);
          if (!room) return;
          const other = myRole === "host" ? room.guest : room.host;
          if (other) send(other, { type: "state", ...msg.state });
        }

        else if (msg.type === "leave") {
          cleanup(myCode, myRole);
          myCode = null; myRole = null;
        }
      } catch { /* ignore parse errors */ }
    });

    ws.on("close", () => { cleanup(myCode, myRole); });
    ws.on("error", () => { cleanup(myCode, myRole); });
  });

  return wss;
}
