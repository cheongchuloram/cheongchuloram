// 장소 검색 속도 측정 (개발 모드, 콘솔에서 await ccerSearchBench())
import {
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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

// 키워드들을 rounds번 순서대로 검색
export async function runSearchBenchmark({
  keywords = DEFAULT_KEYWORDS,
  rounds = 3,
  gapMs = 200,
  limitMs = SEARCH_TIME_LIMIT_MS,
} = {}) {
  console.log(`[search] 키워드 ${keywords.length}개, ${rounds}회 반복`);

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

  const times = samples.filter((s) => s.ms !== null).map((s) => s.ms).sort((a, b) => a - b);
  const errors = samples.filter((s) => s.error).length;
  const overLimit = samples.filter((s) => s.ms !== null && s.ms > limitMs).length;
  const summary = {
    limitMs,
    total: samples.length,
    errors,
    overLimit,
    avgMs: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0,
    p50Ms: percentile(times, 50),
    p95Ms: percentile(times, 95),
    maxMs: times.length ? times[times.length - 1] : 0,
    minMs: times.length ? times[0] : 0,
    sdkLoadMs,
    passed: errors === 0 && overLimit === 0,
    userAgent: navigator.userAgent,
    measuredAt: new Date().toLocaleString("ko-KR"),
  };

  console.table(samples);
  console.table([summary]);
  console.log(
    summary.passed
      ? `[search] 통과 - 평균 ${summary.avgMs}ms, p95 ${summary.p95Ms}ms, 최대 ${summary.maxMs}ms`
      : `[search] 실패 - 2초 초과 ${overLimit}회, 오류 ${errors}회, 최대 ${summary.maxMs}ms`,
  );

  return { summary, samples };
}
