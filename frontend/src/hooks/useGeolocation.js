import { useState, useCallback } from "react";

// 지도 초기 중심 표시용. 참여자 출발지로 사용하지 말 것.
export const DEFAULT_LOCATION = { lat: 37.5665, lng: 126.978 };

const ERROR_MESSAGES = {
  0: "이 브라우저는 위치 기능을 지원하지 않습니다.",
  1: "위치 권한이 거부되었습니다. 브라우저 설정에서 위치 권한을 허용해 주세요.",
  2: "현재 위치를 확인할 수 없습니다. GPS 또는 네트워크 상태를 확인해 주세요.",
  3: "위치 확인 시간이 초과되었습니다. 다시 시도해 주세요.",
};

export default function useGeolocation() {
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [error, setError] = useState(null);

  const clearError = useCallback(() => setError(null), []);

  const locate = useCallback(() => {
    return new Promise((resolve) => {
      const fallback = (code) => {
        setError(ERROR_MESSAGES[code] ?? ERROR_MESSAGES[2]);
        setStatus("error");
        resolve({ ok: false, code, denied: code === 1 });
      };

      if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
        fallback(0);
        return;
      }

      setStatus("loading");
      setError(null);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setStatus("success");
          resolve({
            ok: true,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        (err) => fallback(err.code),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    });
  }, []);

  return { status, error, clearError, locate };
}