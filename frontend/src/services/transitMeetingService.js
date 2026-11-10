const API_URL = import.meta.env.VITE_API_URL?.trim().replace(/\/$/, "") ?? "";

export async function findBalancedMeetingPoints(members) {
  let response;
  try {
	response = await fetch(`${API_URL}/api/v1/transit/meeting-points`, {
	  method: "POST",
	  headers: { "Content-Type": "application/json" },
	  body: JSON.stringify({
		members: members.map(({ name, lat, lng }) => ({ name, lat, lng })),
	  }),
	});
  } catch {
	throw new Error("대중교통 추천 서버에 연결할 수 없습니다. 백엔드 주소와 네트워크를 확인해 주세요.");
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
	throw new Error(payload?.message || "카카오 대중교통 경로 조회에 실패했습니다.");
  }
  if (!Array.isArray(payload)) {
	throw new Error("대중교통 추천 서버에서 올바르지 않은 응답을 받았습니다.");
  }
  return payload;
}
