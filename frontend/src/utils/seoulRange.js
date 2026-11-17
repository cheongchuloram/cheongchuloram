import { getAddressFromCoords } from "../services/kakaoMapService";

export const SEOUL_BOUNDS = {
  minLat: 37.413,
  maxLat: 37.715,
  minLng: 126.734,
  maxLng: 127.19,
};

export const OUT_OF_SEOUL_MESSAGE =
  "현재는 서울 지역만 지원합니다. 서울 안의 위치를 선택해 주세요.";
export const INVALID_LOCATION_MESSAGE =
  "위치 정보를 확인할 수 없습니다. 다시 선택해 주세요.";

export function isInSeoulBounds(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= SEOUL_BOUNDS.minLat &&
    lat <= SEOUL_BOUNDS.maxLat &&
    lng >= SEOUL_BOUNDS.minLng &&
    lng <= SEOUL_BOUNDS.maxLng
  );
}

/**
 * 출발지 후보가 서울인지 검증
 * 반환: { ok: true } | { ok: false, reason, message }
 */
export async function validateSeoulLocation({ lat, lng, address }) {
  const nLat = Number(lat);
  const nLng = Number(lng);

  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) {
    return { ok: false, reason: "invalid", message: INVALID_LOCATION_MESSAGE };
  }

  // 1단계: 좌표 범위
  if (!isInSeoulBounds(nLat, nLng)) {
    return { ok: false, reason: "out_of_seoul", message: OUT_OF_SEOUL_MESSAGE };
  }

  // 2단계: 주소가 서울로 시작하는지
  let text = address;
  if (!text) {
    try {
      text = await getAddressFromCoords(nLat, nLng);
    } catch {
      // 주소 조회 실패 시에는 1단계 결과만으로 통과
      return { ok: true, verified: false };
    }
  }
  if (text && !text.trim().startsWith("서울")) {
    return { ok: false, reason: "out_of_seoul", message: OUT_OF_SEOUL_MESSAGE };
  }
  return { ok: true, verified: true };
}