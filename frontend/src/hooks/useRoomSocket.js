import { useCallback, useEffect, useRef, useState } from "react";

const WS_BASE = import.meta.env.VITE_WS_URL ?? "ws://localhost:8080";
const HEARTBEAT_MS = 25000;
const MAX_BACKOFF_MS = 10000;

/**
 * 방 실시간 동기화 훅.
 * 반환: { members, status, error, sendOrigin, leave }
 *  - status: "connecting" | "open" | "closed"
 *  - members: 서버가 보낸 구성원 목록 (userId, nickname, color, address, lat, lng, isHost, hasOrigin)
 */
export default function useRoomSocket({ roomId, userId, nickname, enabled = true }) {
  const [members, setMembers] = useState([]);
  const [status, setStatus] = useState("connecting");
  const [error, setError] = useState("");

  const socketRef = useRef(null);
  const leftRef = useRef(false);

  useEffect(() => {
    if (!enabled || !roomId || !userId) return undefined;

    let disposed = false; // 이 effect 실행 하나에 묶인 플래그 (StrictMode 중복 연결 방지)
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

  // 내 출발지를 서버에 알린다. 연결이 안 돼 있으면 false
  const sendOrigin = useCallback(({ lat, lng, address }) => {
    const ws = socketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify({ type: "ORIGIN_UPDATE", lat, lng, address }));
    return true;
  }, []);

  // 방 나가기: 서버에 알리고 재연결하지 않는다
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