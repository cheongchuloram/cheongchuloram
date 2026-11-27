// 장소 검색, 좌표->주소 변환 속도 측정 (개발 모드, 콘솔에서 await ccerSearchBench())
import {
  getAddressFromCoords,
  loadKakaoMaps,
  searchPlacesWithTiming,
  SEARCH_TIME_LIMIT_MS,
} from "../services/kakaoMapService";

export const DEFAULT_KEYWORDS = [
  "강남역",
  "홍대입구역",
  "서울역",
  "잠실역",
  "신촌역",
  "건대입구역",
  "노원역",
  "여의도역",
  "광화문",
  "성수동 카페",
  "삼육대학교",
  "왕십리역",
];

// 좌표->주소 변환(역지오코딩) 측정용 서울 좌표
export const DEFAULT_COORDS = [
  { name: "강남역", lat: 37.4979, lng: 127.0276 },
  { name: "홍대입구역", lat: 37.5571, lng: 126.9245 },
  { name: "서울역", lat: 37.5547, lng: 126.9707 },
  { name: "잠실역", lat: 37.5133, lng: 127.1001 },
  { name: "신촌역", lat: 37.5552, lng: 126.9368 },
  { name: "건대입구역", lat: 37.5404, lng: 127.0692 },
  { name: "노원역", lat: 37.6542, lng: 127.0568 },
  { name: "여의도역", lat: 37.5216, lng: 126.9242 },
  { name: "광화문", lat: 37.5759, lng: 126.9768 },
  { name: "성수역", lat: 37.5446, lng: 127.0557 },
  { name: "삼육대학교", lat: 37.6431, lng: 127.1061 },
  { name: "왕십리역", lat: 37.5612, lng: 127.0371 },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

function summarize(samples, limitMs) {
  const times = samples.filter((s) => s.ms !== null).map((s) => s.ms).sort((a, b) => a - b);
  const errors = samples.filter((s) => s.error).length;
  const overLimit = samples.filter((s) => s.ms !== null && s.ms > limitMs).length;
  return {
    limitMs,
    total: samples.length,
    errors,
    overLimit,
    avgMs: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0,
    p50Ms: percentile(times, 50),
    p95Ms: percentile(times, 95),
    maxMs: times.length ? times[times.length - 1] : 0,
    minMs: times.length ? times[0] : 0,
    passed: errors === 0 && overLimit === 0,
  };
}

function printResult(label, summary) {
  console.log(
    summary.passed
      ? `[${label}] 통과 - 평균 ${summary.avgMs}ms, p95 ${summary.p95Ms}ms, 최대 ${summary.maxMs}ms`
      : `[${label}] 실패 - 2초 초과 ${summary.overLimit}회, 오류 ${summary.errors}회, 최대 ${summary.maxMs}ms`,
  );
}

// 키워드 검색, 좌표->주소 변환을 각각 rounds번 순서대로 실행
export async function runSearchBenchmark({
  keywords = DEFAULT_KEYWORDS,
  coords = DEFAULT_COORDS,
  rounds = 3,
  gapMs = 200,
  limitMs = SEARCH_TIME_LIMIT_MS,
} = {}) {
  console.log(`[search] 키워드 ${keywords.length}개, 좌표 ${coords.length}개, ${rounds}회 반복`);

  // SDK 로딩 시간은 따로 기록
  const sdkStartedAt = performance.now();
  await loadKakaoMaps();
  const sdkLoadMs = Math.round(performance.now() - sdkStartedAt);

  const samples = [];
  for (let round = 1; round <= rounds; round += 1) {
    for (const keyword of keywords) {
      try {
        const { places, elapsedMs } = await searchPlacesWithTiming(keyword);
        samples.push({ round, keyword, ms: elapsedMs, results: places.length, ok: elapsedMs <= limitMs });
      } catch (error) {
        samples.push({ round, keyword, ms: null, results: 0, ok: false, error: error.message });
      }
      await sleep(gapMs);
    }
  }

  const reverseSamples = [];
  for (let round = 1; round <= rounds; round += 1) {
    for (const point of coords) {
      const startedAt = performance.now();
      try {
        const address = await getAddressFromCoords(point.lat, point.lng);
        const ms = Math.round(performance.now() - startedAt);
        reverseSamples.push({ round, name: point.name, ms, address, ok: ms <= limitMs });
      } catch (error) {
        reverseSamples.push({ round, name: point.name, ms: null, address: "", ok: false, error: error.message });
      }
      await sleep(gapMs);
    }
  }

  const measuredAt = new Date().toLocaleString("ko-KR");
  const summary = { ...summarize(samples, limitMs), sdkLoadMs, userAgent: navigator.userAgent, measuredAt };
  const reverseSummary = { ...summarize(reverseSamples, limitMs), measuredAt };

  console.log("[search] 키워드 검색");
  console.table(samples);
  console.log("[address] 좌표 -> 주소 변환");
  console.table(reverseSamples);
  console.table([
    { 항목: "키워드 검색", ...summarize(samples, limitMs) },
    { 항목: "좌표->주소", ...summarize(reverseSamples, limitMs) },
  ]);
  printResult("search", summary);
  printResult("address", reverseSummary);

  return { summary, samples, reverseSummary, reverseSamples };
}
