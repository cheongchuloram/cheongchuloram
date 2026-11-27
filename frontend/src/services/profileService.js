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

// Spring Boot API 주소
const PROFILE_API_URL =
    (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

// DB에 저장된 내 프로필 조회
export async function getMyServerProfile(accessToken) {
  if (!accessToken) {
    throw new Error("로그인이 필요합니다.");
  }

  const response = await fetch(
      `${PROFILE_API_URL}/api/users/me`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
  );

  if (!response.ok) {
    throw new Error(
        `프로필 조회에 실패했습니다. (${response.status})`
    );
  }

  return response.json();
}

// DB에 이름과 닉네임 저장
export async function updateMyServerProfile(
    accessToken,
    name,
    nickname
) {
  if (!accessToken) {
    throw new Error("로그인이 필요합니다.");
  }

  const response = await fetch(
      `${PROFILE_API_URL}/api/users/me`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          nickname: nickname.trim(),
        }),
      }
  );

  if (!response.ok) {
    throw new Error(
        `프로필 저장에 실패했습니다. (${response.status})`
    );
  }

  return response.json();
}