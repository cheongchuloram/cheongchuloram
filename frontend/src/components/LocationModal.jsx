import { useState, useEffect, useRef } from "react";
import { searchPlacesByKeyword, getAddressFromCoords, loadKakaoMaps } from "../services/kakaoMapService";
import "./LocationModal.css";

export default function LocationModal({ onClose, onConfirm, setPlaces, initialLocation }) {
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(false);
  const [locationData, setLocationData] = useState(
    initialLocation?.lat != null && initialLocation?.lng != null
      ? { lat: initialLocation.lat, lng: initialLocation.lng, address: initialLocation.address }
      : null,
  );

  const miniMapRef = useRef(null); // 미니 지도 DOM 참조
  const miniMapInstanceRef = useRef(null);
  const miniMarkerRef = useRef(null);
  const initialLocationRef = useRef(locationData);

  function updateMiniMapMarker(lat, lng, kakaoInstance, mapInstance) {
    const kakao = kakaoInstance || window.kakao;
    const map = mapInstance || miniMapInstanceRef.current;
    if (!map || !kakao) return;

    const moveLatLon = new kakao.maps.LatLng(lat, lng);
    miniMarkerRef.current?.setMap(null);

    const marker = new kakao.maps.Marker({
      position: moveLatLon,
      map,
    });
    miniMarkerRef.current = marker;
    map.setCenter(moveLatLon);
  }

  // 1. 미니 지도 초기화 (모달이 뜰 때 실행)
  useEffect(() => {
    let cancelled = false;

    async function initMiniMap() {
      try {
        const kakao = await loadKakaoMaps();
        if (cancelled || !miniMapRef.current) return;

        // 기본 위치 (서울 중심 또는 기본 좌표)
        const defaultLat = initialLocationRef.current?.lat || 37.566826;
        const defaultLng = initialLocationRef.current?.lng || 126.978656;

        const options = {
          center: new kakao.maps.LatLng(defaultLat, defaultLng),
          level: 3,
        };

        const map = new kakao.maps.Map(miniMapRef.current, options);
        miniMapInstanceRef.current = map;

        // 초기 마커 표시
        updateMiniMapMarker(defaultLat, defaultLng, kakao, map);
      } catch (error) {
        console.error("미니 지도 로드 실패:", error);
      }
    }

    initMiniMap();

    return () => {
      cancelled = true;
    };
  }, []);

  // 2. "현재 위치로 설정하기" 버튼 클릭 시 실행
  const handleCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert("이 브라우저는 위치 정보를 지원하지 않습니다.");
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;

          try {
            const address = await getAddressFromCoords(lat, lng);
            const newLoc = { lat, lng, address };

            setLocationData(newLoc);

            // 미니 지도와 마커 업데이트
            updateMiniMapMarker(lat, lng);

            alert(`현재 위치가 설정되었습니다: ${address}`);
          } catch (error) {
            console.warn("현재 좌표의 주소 변환 실패:", error);
            const newLoc = { lat, lng, address: "주소 확인 실패 - 현재 위치" };
            setLocationData(newLoc);
            updateMiniMapMarker(lat, lng);
          } finally {
            setLoading(false);
          }
        },
        (error) => {
          setLoading(false);
          console.warn("위치 정보를 가져오지 못했습니다.", error);
          alert("현재 위치를 가져오지 못했습니다. 검색창에서 출발 주소를 직접 선택해 주세요.");
        },
        { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // 3. 검색창 입력 및 엔터/검색 연동
  const handleSearchChange = async (e) => {
    const value = e.target.value;
    setKeyword(value);

    if (!value.trim()) return;

    try {
      const results = await searchPlacesByKeyword(value);
      if (setPlaces) setPlaces(results);

      // 검색 결과 첫 번째 항목이 있다면 미니 지도도 거기로 이동
      if (results && results.length > 0) {
        const first = results[0];
        const newLoc = { lat: first.lat, lng: first.lng, address: first.address };
        setLocationData(newLoc);
        updateMiniMapMarker(first.lat, first.lng);
      }
    } catch (err) {
      console.error("검색 오류:", err);
    }
  };

  // 4. 설정 완료 버튼 누를 때
  const handleConfirmClick = () => {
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
          <p className="modal-sub">
            {initialLocation?.name
              ? `${initialLocation.name}님의 출발 위치를 설정해주세요`
              : "참가자의 출발 위치를 설정해주세요"}
          </p>

          <button
              className="btn-currentlocation"
              onClick={handleCurrentLocation}
              disabled={loading}
          >
            {loading ? "위치 확인 중..." : "현재 위치로 설정하기"}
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

          {/* 미니 지도 영역 (ref를 연결하여 카카오맵이 렌더링되도록 수정) */}
          <div ref={miniMapRef} className="mini-map" style={{ overflow: 'hidden', position: 'relative' }}>
            {/* 기존에 있던 고정 SVG 핀 대신 실제 카카오 지도 마커가 표시됩니다 */}
          </div>

          <button className="btn-confirm" onClick={handleConfirmClick}>
            이 위치로 설정 완료하기
          </button>
        </div>
      </div>
  );
}