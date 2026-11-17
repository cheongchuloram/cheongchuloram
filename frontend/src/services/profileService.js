// TODO: 백엔드 API(GET/PATCH /api/v1/users/me)가 확정되면 이 파일만 fetch로 교체
const STORAGE_KEY = "ccer_mock_profile";

const DEFAULT_PROFILE = {
  nickname: "",
  email: "test@example.com",
  profileImageUrl: null, // 2.2.6(프로필 사진)에서 연결
  defaultAddress: null, // { address, lat, lng } 또는 null
};

// 기본 주소를 항상 { address, lat, lng } 형태로 맞춘다.
// 가입 시점처럼 문자열만 있는 경우 lat/lng는 null.
function normalizeAddress(value) {
  if (!value) return null;
  if (typeof value === "string") return { address: value, lat: null, lng: null };
  return {
    address: value.address ?? "",
    lat: value.lat ?? null,
    lng: value.lng ?? null,
  };
}

export async function getMyProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : {};
    const merged = { ...DEFAULT_PROFILE, ...saved };
    return { ...merged, defaultAddress: normalizeAddress(merged.defaultAddress) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export async function updateMyProfile({ nickname, defaultAddress }) {
  const current = await getMyProfile();
  const next = {
    ...current,
    nickname,
    defaultAddress: normalizeAddress(defaultAddress),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}