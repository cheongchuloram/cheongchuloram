import { getMyProfile } from "./profileService";
import { searchPlacesByKeyword } from "./kakaoMapService";
import { validateSeoulLocation } from "../utils/seoulRange";

/**
 * 마이페이지에 저장된 기본 주소를 출발지로 변환한다.
 * 반환: { ok: true, origin: { lat, lng, address, source } }
 *     | { ok: false, reason, message }
 */
export async function resolveDefaultAddressOrigin() {
  const profile = await getMyProfile();
  const saved = profile.defaultAddress;

  if (!saved || !saved.address) {
    return {
      ok: false,
      reason: "no_default_address",
      message: "등록된 기본 주소가 없습니다. 마이페이지에서 기본 주소를 먼저 등록해 주세요.",
    };
  }

  let { address, lat, lng } = saved;

  // 가입 때 문자열로만 저장된 주소는 좌표가 없어서 검색으로 좌표를 구한다
  if (lat == null || lng == null) {
    try {
      const places = await searchPlacesByKeyword(address);
      if (places.length === 0) {
        return {
          ok: false,
          reason: "geocode_failed",
          message: "기본 주소의 위치를 찾을 수 없습니다. 마이페이지에서 주소를 다시 선택해 주세요.",
        };
      }
      lat = places[0].lat;
      lng = places[0].lng;
    } catch {
      return {
        ok: false,
        reason: "geocode_failed",
        message: "주소 변환에 실패했습니다. 잠시 후 다시 시도해 주세요.",
      };
    }
  }

  const check = await validateSeoulLocation({ lat, lng, address });
  if (!check.ok) return check;

  return { ok: true, origin: { lat, lng, address, source: "default" } };
}