import { useRef, useState, useCallback, useEffect } from "react";

export type RemotePlayerState = {
  x: number;
  y: number;
  angle: number;
  shape: string;
  color: string;
  health: number;
};

export type RoomStatus = "idle" | "creating" | "waiting" | "joining" | "connected" | "error";

export function useOnlineRoom() {
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus]         = useState<RoomStatus>("idle");
  const [roomCode, setRoomCode]     = useState<string | null>(null);
  const [error, setError]           = useState<string | null>(null);
  const [remoteInfo, setRemoteInfo] = useState<{ shape: string; color: string; displayName?: string; frame?: string; badge?: string } | null>(null);
  const remoteStateRef              = useRef<RemotePlayerState | null>(null);

  const openSocket = useCallback((onOpen: (ws: WebSocket) => void) => {
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null; }
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${location.host}/ws`);
    wsRef.current = ws;

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "created") {
          setRoomCode(msg.code);
          setStatus("waiting");
        } else if (msg.type === "guest-joined") {
          setStatus("connected");
          setRemoteInfo({ shape: msg.guestShape, color: msg.guestColor, displayName: msg.guestName, frame: msg.guestFrame, badge: msg.guestBadge });
        } else if (msg.type === "joined") {
          setStatus("connected");
          setRemoteInfo({ shape: msg.hostShape, color: msg.hostColor, displayName: msg.hostName, frame: msg.hostFrame, badge: msg.hostBadge });
        } else if (msg.type === "state") {
          remoteStateRef.current = msg as RemotePlayerState;
        } else if (msg.type === "peer-left") {
          setStatus("error");
          setError("Opponent disconnected");
          remoteStateRef.current = null;
        } else if (msg.type === "error") {
          setStatus("error");
          setError(msg.message ?? "Unknown error");
        }
      } catch { /* ignore */ }
    };

    ws.onclose = () => {
      if (wsRef.current === ws) wsRef.current = null;
    };

    if (ws.readyState === WebSocket.OPEN) {
      onOpen(ws);
    } else {
      ws.addEventListener("open", () => onOpen(ws), { once: true });
    }
  }, []);

  const createRoom = useCallback((shape: string, color: string, profile?: { displayName: string; frame: string; badge: string }) => {
    setStatus("creating");
    setError(null);
    setRoomCode(null);
    setRemoteInfo(null);
    openSocket((ws) => {
      ws.send(JSON.stringify({ type: "create", shape, color, profile }));
    });
  }, [openSocket]);

  const joinRoom = useCallback((code: string, shape: string, color: string, profile?: { displayName: string; frame: string; badge: string }) => {
    setStatus("joining");
    setError(null);
    setRemoteInfo(null);
    openSocket((ws) => {
      ws.send(JSON.stringify({ type: "join", code: code.trim(), shape, color, profile }));
    });
  }, [openSocket]);

  const sendState = useCallback((state: { x: number; y: number; angle: number; health: number }) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "state", state }));
    }
  }, []);

  const disconnect = useCallback(() => {
    const ws = wsRef.current;
    if (ws) {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "leave" }));
      ws.close();
      wsRef.current = null;
    }
    setStatus("idle");
    setRoomCode(null);
    setError(null);
    setRemoteInfo(null);
    remoteStateRef.current = null;
  }, []);

  useEffect(() => () => { wsRef.current?.close(); }, []);

  return { status, roomCode, error, remoteInfo, remoteStateRef, createRoom, joinRoom, sendState, disconnect };
}
