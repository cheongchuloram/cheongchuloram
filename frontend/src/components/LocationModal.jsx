import { useState, useEffect, useRef } from "react";
import { searchPlacesByKeyword, getAddressFromCoords, loadKakaoMaps } from "../services/kakaoMapService";
import "./LocationModal.css";

export default function LocationModal({ onClose, onConfirm, setCurrentLocation, setPlaces }) {
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(false);
  const [locationData, setLocationData] = useState(null); // { lat, lng, address }

  const miniMapRef = useRef(null); // 미니 지도 DOM 참조
  const miniMapInstanceRef = useRef(null);
  const miniMarkerRef = useRef(null);

  // 1. 미니 지도 초기화 (모달이 뜰 때 실행)
  useEffect(() => {
    let cancelled = false;

    async function initMiniMap() {
      try {
        const kakao = await loadKakaoMaps();
        if (cancelled || !miniMapRef.current) return;

        // 기본 위치 (서울 중심 또는 기본 좌표)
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

  // 미니 지도 마커 업데이트 및 중심 이동 함수
  const updateMiniMapMarker = (lat, lng, kakaoInstance, mapInstance) => {
    const kakao = kakaoInstance || window.kakao;
    const map = mapInstance || miniMapInstanceRef.current;
    if (!map || !kakao) return;

    const moveLatLon = new kakao.maps.LatLng(lat, lng);

    // 기존 마커 제거
    if (miniMarkerRef.current) {
      miniMarkerRef.current.setMap(null);
    }

    // 새 마커 생성
    const marker = new kakao.maps.Marker({
      position: moveLatLon,
      map: map,
    });
    miniMarkerRef.current = marker;

    // 지도 중심 이동
    map.setCenter(moveLatLon);
  };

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
            if (setCurrentLocation) setCurrentLocation(newLoc);

            // 미니 지도와 마커 업데이트
            updateMiniMapMarker(lat, lng);

            alert(`현재 위치가 설정되었습니다: ${address}`);
          } catch (err) {
            const newLoc = { lat, lng, address: "현재 위치" };
            setLocationData(newLoc);
            if (setCurrentLocation) setCurrentLocation(newLoc);
            updateMiniMapMarker(lat, lng);
          } finally {
            setLoading(false);
          }
        },
        (error) => {
          setLoading(false);
          console.warn("위치 정보를 가져오지 못했습니다.", error);
          alert("위치 권한이 거부되었거나 GPS를 사용할 수 없어 서울 중심부로 대체합니다.");

          const defaultLoc = { lat: 37.566826, lng: 126.978656, address: "서울 중심부 (기본)" };
          setLocationData(defaultLoc);
          if (setCurrentLocation) setCurrentLocation(defaultLoc);
          updateMiniMapMarker(defaultLoc.lat, defaultLoc.lng);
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
          <p className="modal-sub">내 현재 위치를 설정해주세요</p>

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