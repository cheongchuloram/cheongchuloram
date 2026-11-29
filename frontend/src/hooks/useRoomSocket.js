import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

const HEARTBEAT_MS = 10000;
const MAX_BACKOFF_MS = 10000;

const NO_RETRY_CODES = new Set([4401, 4403]);

function getWsBase() {
  const wsUrl = (import.meta.env.VITE_WS_URL || "").replace(/\/$/, "");

  if (wsUrl) {
    return wsUrl;
  }

  const apiUrl = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

  if (apiUrl) {
    return apiUrl.replace(/^http/, "ws");
  }

  const protocol =
      window.location.protocol === "https:" ? "wss" : "ws";

  return `${protocol}://${window.location.host}`;
}

// 방 참여자 실시간 동기화 (FR-010)
export default function useRoomSocket({
                                        roomId,
                                        accessToken,
                                        enabled = true,
                                        onMembersChanged,
                                      }) {
  const [status, setStatus] = useState("connecting");
  const [onlineUserIds, setOnlineUserIds] = useState([]);

  const socketRef = useRef(null);
  const closingRef = useRef(false);

  const onChangedRef = useRef(onMembersChanged);
  onChangedRef.current = onMembersChanged;

  useEffect(() => {
    if (!enabled || !roomId || !accessToken) {
      return undefined;
    }

    let disposed = false;
    let retry = 0;
    let retryTimer = null;
    let heartbeat = null;

    closingRef.current = false;

    const connect = () => {
      const ws = new WebSocket(
          `${getWsBase()}/ws/rooms?roomId=${encodeURIComponent(roomId)}`
      );

      socketRef.current = ws;

      ws.onopen = () => {
        // URL 대신 첫 메시지로 JWT 전달
        ws.send(
            JSON.stringify({
              type: "AUTH",
              token: accessToken,
            })
        );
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
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: "PING" }));
            }
          }, HEARTBEAT_MS);
        } else if (msg.type === "MEMBERS_CHANGED") {
          setOnlineUserIds(
              Array.isArray(msg.online) ? msg.online : []
          );

          onChangedRef.current?.();
        }
      };

      ws.onclose = (event) => {
        clearInterval(heartbeat);

        if (
            disposed ||
            closingRef.current ||
            NO_RETRY_CODES.has(event.code)
        ) {
          setStatus("closed");
          return;
        }

        setStatus("connecting");

        const delay = Math.min(
            1000 * 2 ** retry,
            MAX_BACKOFF_MS
        );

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
      ws.send(JSON.stringify({ type }));
    } else {
      ws?.close();
    }

    setStatus("closed");
  }, []);

  // 출발지 등 회원정보 변경 알림
  const notifyChanged = useCallback(() => {
    const ws = socketRef.current;

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
          JSON.stringify({
            type: "REFRESH",
          })
      );
    }
  }, []);

  // 서버에서 방 나가기 처리가 끝났을 때 사용
  const leave = useCallback(() => {
    sendAndClose("LEAVE");
  }, [sendAndClose]);

  // 홈 이동: DB 방 참여 상태 유지
  const away = useCallback(() => {
    sendAndClose("AWAY");
  }, [sendAndClose]);

  return {
    status,
    onlineUserIds,
    notifyChanged,
    leave,
    away,
  };
}