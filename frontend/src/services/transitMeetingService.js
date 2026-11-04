const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

export async function findBalancedMeetingPoints(members) {
  const response = await fetch(`${API_URL}/api/v1/transit/meeting-points`, {
	method: "POST",
	headers: { "Content-Type": "application/json" },
	body: JSON.stringify({
	  members: members.map(({ name, lat, lng }) => ({ name, lat, lng })),
	}),
  });

  const result = await response.json().catch(() => null);
  if (!response.ok) {
	throw new Error(
	  result?.message || "대중교통 경로를 계산하지 못했습니다. 잠시 후 다시 시도해 주세요.",
	);
  }
  if (!Array.isArray(result)) {
	throw new Error("대중교통 추천 결과 형식이 올바르지 않습니다.");
  }
  return result;
}
