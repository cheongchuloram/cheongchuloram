import { useCallback, useEffect, useRef, useState } from "react";

const WS_BASE = import.meta.env.VITE_WS_URL ?? "ws://localhost:8080";
const HEARTBEAT_MS = 25000;
const MAX_BACKOFF_MS = 10000;

// 방 참여자 실시간 동기화 (WebSocket)
// status: connecting / open / closed
export default function useRoomSocket({ roomId, userId, nickname, enabled = true }) {
  const [members, setMembers] = useState([]);
  const [status, setStatus] = useState("connecting");
  const [error, setError] = useState("");

  const socketRef = useRef(null);
  const leftRef = useRef(false);

  useEffect(() => {
    if (!enabled || !roomId || !userId) return undefined;

    let disposed = false; // StrictMode에서 두 번 연결되는 거 방지
    let retry = 0;
    let retryTimer = null;
    let heartbeat = null;
    leftRef.current = false;

    const connect = () => {
      const url =
        `${WS_BASE}/ws/rooms?roomId=${encodeURIComponent(roomId)}` +
        `&userId=${encodeURIComponent(userId)}` +
        `&nickname=${encodeURIComponent(nickname || "참여자")}`;

      const ws = new WebSocket(url);
      socketRef.current = ws;

      ws.onopen = () => {
        retry = 0;
        setStatus("open");
        setError("");
        heartbeat = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "PING" }));
          }
        }, HEARTBEAT_MS);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "SNAPSHOT") {
            setMembers(msg.members ?? []);
          } else if (msg.type === "ERROR") {
            setError(msg.message ?? "오류가 발생했습니다.");
          }
        } catch {
          // 알 수 없는 메시지는 무시
        }
      };

      ws.onclose = () => {
        clearInterval(heartbeat);
        if (disposed || leftRef.current) return;
        setStatus("connecting");
        const delay = Math.min(1000 * 2 ** retry, MAX_BACKOFF_MS);
        retry += 1;
        retryTimer = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      disposed = true;
      clearTimeout(retryTimer);
      clearInterval(heartbeat);
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [enabled, roomId, userId, nickname]);

  // 내 출발지 전송 (연결 안 돼 있으면 false)
  const sendOrigin = useCallback(({ lat, lng, address }) => {
    const ws = socketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify({ type: "ORIGIN_UPDATE", lat, lng, address }));
    return true;
  }, []);

  // 방 나가기 (재연결 안 함)
  const leave = useCallback(() => {
    leftRef.current = true;
    const ws = socketRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "LEAVE" }));
    }
    ws?.close();
    setStatus("closed");
    setMembers([]);
  }, []);

  return { members, status, error, sendOrigin, leave };
}