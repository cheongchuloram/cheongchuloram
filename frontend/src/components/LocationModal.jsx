import { useState, useEffect, useRef } from "react";
import { searchPlacesWithTiming, getAddressFromCoords, loadKakaoMaps } from "../services/kakaoMapService";
import "./LocationModal.css";
import { validateSeoulLocation } from "../utils/seoulRange";
import { resolveDefaultAddressOrigin } from "../services/originService";

// 검색 디바운스(ms)
const SEARCH_DEBOUNCE_MS = 300;

function SearchStatus({ status }) {
  if (status.state === "searching") {
    return <p className="search-status">검색 중...</p>;
  }
  if (status.state === "error") {
    return <p className="search-status search-status--error">{status.message}</p>;
  }
  if (status.state !== "done") return null;

  const seconds = (status.elapsedMs / 1000).toFixed(2);
  return (
    <p className={`search-status${status.withinLimit ? "" : " search-status--slow"}`}>
      {status.count > 0 ? `검색 결과 ${status.count}건` : "검색 결과가 없습니다"}
      {/* 응답 시간은 개발 모드에서만 */}
      {import.meta.env.DEV && ` (${seconds}초${status.withinLimit ? "" : ", 2초 초과"})`}
    </p>
  );
}

export default function LocationModal({ onClose, onConfirm, setPlaces }) {
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(false);
  const [locationData, setLocationData] = useState(null); // { lat, lng, address }
  const [searchStatus, setSearchStatus] = useState({ state: "idle" });
  const searchRequestIdRef = useRef(0);

  const miniMapRef = useRef(null); // 미니 지도 DOM 참조
  const miniMapInstanceRef = useRef(null);
  const miniMarkerRef = useRef(null);

  // 미니 지도 초기화
  useEffect(() => {
    let cancelled = false;

    async function initMiniMap() {
      try {
        const kakao = await loadKakaoMaps();
        if (cancelled || !miniMapRef.current) return;

        // 기본 위치: 서울시청
        const defaultLat = locationData?.lat || 37.566826;
        const defaultLng = locationData?.lng || 126.978656;

        const options = {
          center: new kakao.maps.LatLng(defaultLat, defaultLng),
          level: 3,
        };

        const map = new kakao.maps.Map(miniMapRef.current, options);
        miniMapInstanceRef.current = map;

        // 초기 마커 표시
        updateMiniMapMarker(defaultLat, defaultLng, kakao, map);
      } catch (err) {
        console.error("미니 지도 로드 실패:", err);
      }
    }

    initMiniMap();

    return () => {
      cancelled = true;
    };
  }, []);

  // 마커 옮기고 지도 중심 이동
  const updateMiniMapMarker = (lat, lng, kakaoInstance, mapInstance) => {
    const kakao = kakaoInstance || window.kakao;
    const map = mapInstance || miniMapInstanceRef.current;
    if (!map || !kakao) return;

    const moveLatLon = new kakao.maps.LatLng(lat, lng);

    if (miniMarkerRef.current) {
      miniMarkerRef.current.setMap(null);
    }

    const marker = new kakao.maps.Marker({
      position: moveLatLon,
      map: map,
    });
    miniMarkerRef.current = marker;

    map.setCenter(moveLatLon);
  };

  // 현재 위치로 설정
  const handleCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert("이 브라우저는 위치 정보를 지원하지 않습니다. 장소를 검색하거나 지도에서 직접 지정해 주세요.");
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;

          try {
            // 서울 범위 먼저 체크
            const check = await validateSeoulLocation({ lat, lng });
            if (!check.ok) {
              alert(check.message);
              return;
            }

            let address;
            try {
              address = await getAddressFromCoords(lat, lng);
            } catch {
              address = "현재 위치";
            }

            // 선택만 하고 저장은 설정 완료 누를 때
            setLocationData({ lat, lng, address });
            updateMiniMapMarker(lat, lng);

            if (address !== "현재 위치") {
              alert(`현재 위치가 선택되었습니다: ${address}`);
            }
          } finally {
            setLoading(false);
          }
        },
        (error) => {
          setLoading(false);
          console.warn("위치 정보를 가져오지 못했습니다.", error);

          // 위치 못 가져오면 기본 좌표 안 쓰고 안내만
          const messages = {
            1: "위치 권한이 거부되었습니다. 브라우저 설정에서 허용하거나 아래에서 장소를 검색해 직접 지정해 주세요.",
            2: "현재 위치를 확인할 수 없습니다. 네트워크를 확인하거나 장소를 검색해 지정해 주세요.",
            3: "위치 확인 시간이 초과되었습니다. 다시 시도하거나 장소를 검색해 지정해 주세요.",
          };
          alert(messages[error.code] ?? messages[2]);
        },
        { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // 기본 주소로 설정
  const handleDefaultAddress = async () => {
    setLoading(true);
    try {
      const result = await resolveDefaultAddressOrigin();
      if (!result.ok) {
        alert(result.message);
        return;
      }

      const { lat, lng, address } = result.origin;
      // 현재 위치랑 똑같이 선택만
      setLocationData({ lat, lng, address });
      updateMiniMapMarker(lat, lng);
    } finally {
      setLoading(false);
    }
  };

  // 장소 검색 (입력 멈추면 검색, 이전 요청 결과는 무시)
  useEffect(() => {
    const value = keyword.trim();
    if (!value) {
      setSearchStatus({ state: "idle" });
      return undefined;
    }

    const requestId = ++searchRequestIdRef.current;
    const timer = setTimeout(async () => {
      setSearchStatus({ state: "searching" });
      try {
        const { places: results, elapsedMs, withinLimit } = await searchPlacesWithTiming(value);
        if (requestId !== searchRequestIdRef.current) return; // 이전 요청이면 무시

        if (setPlaces) setPlaces(results);
        setSearchStatus({ state: "done", count: results.length, elapsedMs, withinLimit });

        // 첫 번째 결과로 미니 지도 이동
        if (results.length > 0) {
          const first = results[0];
          const newLoc = { lat: first.lat, lng: first.lng, address: first.address };
          setLocationData(newLoc);
          updateMiniMapMarker(first.lat, first.lng);
        }
      } catch (err) {
        if (requestId !== searchRequestIdRef.current) return;
        console.error("검색 오류:", err);
        setSearchStatus({ state: "error", message: err.message || "장소 검색에 실패했습니다." });
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [keyword]);

  const handleSearchChange = (e) => {
    setKeyword(e.target.value);
  };

  // 설정 완료
  const handleConfirmClick = () => {
    if (!locationData) {
      alert("위치를 먼저 선택해 주세요. 현재 위치를 쓰거나 장소를 검색해 지정할 수 있어요.");
      return;
    }
    if (onConfirm) onConfirm(locationData);
  };

  return (
      <div className="overlay">
        <div className="modal">
          <button className="back" onClick={onClose} aria-label="뒤로가기">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#222" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <h2 className="modal-title">위치 설정</h2>
          <p className="modal-sub">내 현재 위치를 설정해주세요</p>

          <button
              className="btn-currentlocation"
              onClick={handleCurrentLocation}
              disabled={loading}
          >
            {loading ? "위치 확인 중..." : "현재 위치로 설정하기"}
          </button>
          <button
              className="btn-currentlocation"
              onClick={handleDefaultAddress}
              disabled={loading}
          >
            기본 주소로 설정하기
          </button>

          {locationData?.address && (
              <p style={{ fontSize: '12px', color: '#28a745', margin: '5px 0', textAlign: 'center', fontWeight: 'bold' }}>
                선택된 주소: {locationData.address}
              </p>
          )}

          <div className="search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
                value={keyword}
                onChange={handleSearchChange}
                placeholder="내 위치 찾기 (장소 검색)..."
            />
          </div>
          <SearchStatus status={searchStatus} />

          {/* 미니 지도 */}
          <div ref={miniMapRef} className="mini-map" style={{ overflow: 'hidden', position: 'relative' }}>
          </div>

          <button className="btn-confirm" onClick={handleConfirmClick}>
            이 위치로 설정 완료하기
          </button>
        </div>
      </div>
  );
}
