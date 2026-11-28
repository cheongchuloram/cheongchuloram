import { useCallback, useEffect, useRef, useState } from "react";

const HEARTBEAT_MS = 10000;
const MAX_BACKOFF_MS = 10000;
// 서버가 인증 실패(4401), 방 참여자 아님(4403)으로 끊으면 재연결 안 함
const NO_RETRY_CODES = new Set([4401, 4403]);

function getWsBase() {
  const wsUrl = (import.meta.env.VITE_WS_URL || "").replace(/\/$/, "");
  if (wsUrl) return wsUrl;
  const apiUrl = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
  if (apiUrl) return apiUrl.replace(/^http/, "ws");
  // 개발 서버에선 vite가 /ws를 백엔드로 전달
  const protocol = window.location.protocol === "https:" ? "wss" : "ws";
  return `${protocol}://${window.location.host}`;
}

// 방 참여자 실시간 동기화 (FR-010)
// 서버가 MEMBERS_CHANGED를 보내면 onMembersChanged 호출 -> 참여자 목록 다시 조회
export default function useRoomSocket({ roomId, accessToken, enabled = true, onMembersChanged }) {
  const [status, setStatus] = useState("connecting"); // connecting / open / closed
  const [onlineUserIds, setOnlineUserIds] = useState([]);

  const socketRef = useRef(null);
  const closingRef = useRef(false); // 나가기, 홈 이동으로 직접 닫는 중
  const onChangedRef = useRef(onMembersChanged);
  onChangedRef.current = onMembersChanged;

  useEffect(() => {
    if (!enabled || !roomId || !accessToken) return undefined;

    let disposed = false; // StrictMode에서 두 번 연결되는 거 방지
    let retry = 0;
    let retryTimer = null;
    let heartbeat = null;
    closingRef.current = false;

    const connect = () => {
      const ws = new WebSocket(`${getWsBase()}/ws/rooms?roomId=${encodeURIComponent(roomId)}`);
      socketRef.current = ws;

      ws.onopen = () => {
        // 토큰은 주소 대신 첫 메시지로 보냄
        ws.send(JSON.stringify({ type: "AUTH", token: accessToken }));
      };

      ws.onmessage = (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        if (msg.type === "READY") {
          retry = 0;
          setStatus("open");
          clearInterval(heartbeat);
          heartbeat = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "PING" }));
          }, HEARTBEAT_MS);
        } else if (msg.type === "MEMBERS_CHANGED") {
          setOnlineUserIds(Array.isArray(msg.online) ? msg.online : []);
          onChangedRef.current?.();
        }
      };

      ws.onclose = (event) => {
        clearInterval(heartbeat);
        if (disposed || closingRef.current || NO_RETRY_CODES.has(event.code)) {
          setStatus("closed");
          return;
        }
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
  }, [enabled, roomId, accessToken]);

  const sendAndClose = useCallback((type) => {
    closingRef.current = true;
    const ws = socketRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type })); // 서버가 받고 연결을 닫음
    } else {
      ws?.close();
    }
    setStatus("closed");
  }, []);

  // 내 정보(출발지 등)가 바뀌었다고 다른 참여자에게 알림
  const notifyChanged = useCallback(() => {
    const ws = socketRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "REFRESH" }));
  }, []);

  // 방 나가기 완료 후 호출 (서버에서 이미 나가기 처리됨)
  const leave = useCallback(() => sendAndClose("LEAVE"), [sendAndClose]);

  // 홈 화면으로 이동 (방에는 남음)
  const away = useCallback(() => sendAndClose("AWAY"), [sendAndClose]);

  return { status, onlineUserIds, notifyChanged, leave, away };
}
