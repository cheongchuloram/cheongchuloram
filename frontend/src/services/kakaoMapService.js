let kakaoSdkPromise;

export function loadKakaoMaps() {
  if (typeof window === "undefined") {
	return Promise.reject(new Error("카카오맵은 브라우저에서만 사용할 수 있습니다."));
  }

  if (window.kakao?.maps?.services) {
	return Promise.resolve(window.kakao);
  }

  if (kakaoSdkPromise) {
	return kakaoSdkPromise;
  }

  const appKey = import.meta.env.VITE_KAKAO_MAP_KEY?.trim();
  if (!appKey) {
	return Promise.reject(
	  new Error("frontend/.env.local에 VITE_KAKAO_MAP_KEY를 설정해 주세요."),
	);
  }

  kakaoSdkPromise = new Promise((resolve, reject) => {
	const script = document.createElement("script");
	script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&libraries=services&autoload=false`;
	script.async = true;
	script.onload = () => {
	  const kakao = window.kakao;
	  if (!kakao?.maps?.load) {
		reject(new Error("카카오맵 SDK를 초기화할 수 없습니다."));
		return;
	  }

	  kakao.maps.load(() => {
		if (kakao.maps.services) {
		  resolve(kakao);
		} else {
		  reject(new Error("카카오맵 Services 라이브러리를 불러오지 못했습니다."));
		}
	  });
	};
	script.onerror = () => reject(new Error("카카오맵 SDK를 불러오지 못했습니다."));
	document.head.appendChild(script);
  }).catch((error) => {
	kakaoSdkPromise = undefined;
	throw error;
  });

  return kakaoSdkPromise;
}

/**
 * Search Kakao Places by keyword. An empty result is returned when no place matches.
 * @param {string} keyword
 * @returns {Promise<Array<object>>}
 */
export async function searchPlacesByKeyword(keyword) {
  if (typeof keyword !== "string" || !keyword.trim()) {
	throw new Error("검색어를 입력해 주세요.");
  }

  const kakao = await loadKakaoMaps();
  return new Promise((resolve, reject) => {
	const places = new kakao.maps.services.Places();
	places.keywordSearch(keyword.trim(), (data, status) => {
	  if (status === kakao.maps.services.Status.OK) {
		resolve(
		  data.map((place) => ({
			id: place.id,
			placeName: place.place_name,
			address: place.road_address_name || place.address_name,
			lat: Number(place.y),
			lng: Number(place.x),
		  })),
		);
	  } else if (status === kakao.maps.services.Status.ZERO_RESULT) {
		resolve([]);
	  } else {
		reject(new Error("장소 검색에 실패했습니다. 잠시 후 다시 시도해 주세요."));
	  }
	});
  });
}

/**
 * Convert latitude and longitude to an address string.
 * @param {number} lat
 * @param {number} lng
 * @returns {Promise<string>}
 */
export async function getAddressFromCoords(lat, lng) {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
	throw new Error("위도는 -90에서 90 사이의 숫자여야 합니다.");
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
	throw new Error("경도는 -180에서 180 사이의 숫자여야 합니다.");
  }

  const kakao = await loadKakaoMaps();
  return new Promise((resolve, reject) => {
	const geocoder = new kakao.maps.services.Geocoder();
	geocoder.coord2Address(lng, lat, (result, status) => {
	  if (status === kakao.maps.services.Status.OK && result.length > 0) {
		const address =
		  result[0].road_address?.address_name ||
		  result[0].address?.address_name;
		if (address) {
		  resolve(address);
		} else {
		  reject(new Error("해당 좌표에서 주소 정보를 찾을 수 없습니다."));
		}
	  } else {
		reject(new Error("해당 좌표의 주소를 찾을 수 없습니다."));
	  }
	});
  });
}

// 검색 기준 시간 2초
export const SEARCH_TIME_LIMIT_MS = 2000;
// 응답 안 오면 10초 후 실패 처리
const SEARCH_GIVE_UP_MS = 10000;

// 검색 + 걸린 시간 측정
export async function searchPlacesWithTiming(keyword) {
  const startedAt = performance.now();
  let timer;
  const giveUp = new Promise((_, reject) => {
	timer = setTimeout(
	  () => reject(new Error("장소 검색 응답이 너무 늦습니다. 잠시 후 다시 시도해 주세요.")),
	  SEARCH_GIVE_UP_MS,
	);
  });

  try {
	const places = await Promise.race([searchPlacesByKeyword(keyword), giveUp]);
	const elapsedMs = Math.round(performance.now() - startedAt);
	const withinLimit = elapsedMs <= SEARCH_TIME_LIMIT_MS;
	if (!withinLimit) {
	  console.warn(
		`[search] "${keyword}" ${elapsedMs}ms (2초 초과)`,
	  );
	}
	return { places, elapsedMs, withinLimit };
  } finally {
	clearTimeout(timer);
  }
}
