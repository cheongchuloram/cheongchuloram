const ODSAY_API_URL = "https://api.odsay.com/v1/api/searchPubTransPathT";
const ODSAY_API_KEY = import.meta.env.VITE_ODSAY_API_KEY?.trim();
const SEOUL_STATIONS = [
  { stationName: "서울역", lat: 37.5547, lng: 126.9707 },
  { stationName: "시청역", lat: 37.5657, lng: 126.9779 },
  { stationName: "종로3가역", lat: 37.571, lng: 126.9918 },
  { stationName: "홍대입구역", lat: 37.5572, lng: 126.9245 },
  { stationName: "여의도역", lat: 37.5219, lng: 126.9243 },
  { stationName: "용산역", lat: 37.5299, lng: 126.9648 },
  { stationName: "왕십리역", lat: 37.5615, lng: 127.0381 },
  { stationName: "동대문역사문화공원역", lat: 37.5657, lng: 127.0095 },
  { stationName: "강남역", lat: 37.4979, lng: 127.0276 },
  { stationName: "사당역", lat: 37.4765, lng: 126.9816 },
  { stationName: "고속터미널역", lat: 37.5048, lng: 127.0049 },
  { stationName: "잠실역", lat: 37.5133, lng: 127.1001 },
];
const CANDIDATE_COUNT = 5;

export async function findBalancedMeetingPoints(members) {
  if (!ODSAY_API_KEY) {
	throw new Error("frontend/.env.local에 VITE_ODSAY_API_KEY를 설정해 주세요.");
  }

  const centerLat = members.reduce((sum, member) => sum + member.lat, 0) / members.length;
  const centerLng = members.reduce((sum, member) => sum + member.lng, 0) / members.length;
  const candidates = [...SEOUL_STATIONS]
	.sort((left, right) => distanceSquared(centerLat, centerLng, left) - distanceSquared(centerLat, centerLng, right))
	.slice(0, CANDIDATE_COUNT);
  const recommendations = [];

  for (const candidate of candidates) {
	const memberTravelTimes = [];
	for (const member of members) {
	  const route = await searchTransitRoute(member, candidate);
	  if (route === null) break;
	  memberTravelTimes.push({ name: member.name, ...route });
	}

	if (memberTravelTimes.length === members.length) {
	  const times = memberTravelTimes.map(({ minutes }) => minutes);
	  recommendations.push({
		...candidate,
		averageMinutes: Math.round(times.reduce((sum, minutes) => sum + minutes, 0) / times.length),
		timeSpreadMinutes: Math.max(...times) - Math.min(...times),
		memberTravelTimes,
	  });
	}
  }

  if (recommendations.length === 0) {
	throw new Error("모든 참가자가 대중교통으로 이동할 수 있는 서울 후보지를 찾지 못했습니다.");
  }

  return recommendations.sort((left, right) =>
	left.timeSpreadMinutes - right.timeSpreadMinutes || left.averageMinutes - right.averageMinutes,
  );
}

export async function searchTransitRoute(origin, destination) {
  if (!ODSAY_API_KEY) {
	throw new Error("frontend/.env.local에 VITE_ODSAY_API_KEY를 설정해 주세요.");
  }

  const params = new URLSearchParams({
	apiKey: ODSAY_API_KEY,
	SX: String(origin.lng),
	SY: String(origin.lat),
	EX: String(destination.lng),
	EY: String(destination.lat),
  });

  let response;
  try {
	response = await fetch(`${ODSAY_API_URL}?${params}`);
  } catch {
	throw new Error("ODsay 요청이 브라우저에서 차단되었습니다. 네트워크와 CORS/허용 도메인 설정을 확인해 주세요.");
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.error) {
	const errorText = JSON.stringify(payload?.error ?? payload ?? {});
	if (errorText.includes("ApiKeyAuthFailed")) {
	  throw new Error("ODsay 인증에 실패했습니다. URI 플랫폼 키와 허용 도메인을 확인해 주세요.");
	}
	throw new Error("ODsay 경로 요청에 실패했습니다. API 권한과 사용량을 확인해 주세요.");
  }

  const path = payload?.result?.path?.[0];
  if (!path) return null;

  const minutes = Number(path.info?.totalTime);
  if (!Number.isInteger(minutes) || minutes <= 0) {
	throw new Error("ODsay 경로 응답에 유효한 총 이동시간이 없습니다.");
  }

  const transitSegments = (Array.isArray(path.subPath) ? path.subPath : [])
	.filter((segment) => segment.trafficType === 1 || segment.trafficType === 2).length;
  const walkingSegments = (Array.isArray(path.subPath) ? path.subPath : [])
	.filter((segment) => segment.trafficType === 3);

  return {
	minutes,
	transfers: Math.max(0, transitSegments - 1),
	walkingDistanceMeters: walkingSegments.reduce((sum, segment) => sum + (Number(segment.distance) || 0), 0),
	walkingTimeMinutes: walkingSegments.reduce((sum, segment) => sum + (Number(segment.sectionTime) || 0), 0),
  };
}

function distanceSquared(lat, lng, station) {
  const adjustedLng = (lng - station.lng) * Math.cos(((lat + station.lat) / 2) * Math.PI / 180);
  const latDifference = lat - station.lat;
  return latDifference ** 2 + adjustedLng ** 2;
}
