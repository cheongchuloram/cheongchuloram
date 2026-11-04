import { useEffect, useRef, useState } from "react";
import { loadKakaoMaps } from "../services/kakaoMapService";
import "./MapView.css";

export default function MapView({ currentLocation, places = [], recommendations = [], selectedPlace }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);
  const [error, setError] = useState("");
  const [mapReady, setMapReady] = useState(false);

  // 1. 지도 초기화
  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      try {
        const kakao = await loadKakaoMaps();

        if (cancelled || !mapRef.current) return;
        const options = {
          center: new kakao.maps.LatLng(37.642952, 127.105476), // 기본 위치
          level: 4,
        };

        mapInstanceRef.current = new kakao.maps.Map(mapRef.current, options);
        setMapReady(true);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "지도를 불러오지 못했습니다");
          console.error("지도 불러오기 실패:", err);
        }
      }
    }
    initMap();

    return () => {
      cancelled = true;
    };
  }, []);

  // 2. 내 위치(currentLocation) 변경 시 마커 생성 및 panTo 이동
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!mapReady || !map || !window.kakao || !window.kakao.maps) return;

    // 기존 마커 제거
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    // 내 위치가 들어왔을 때 마커 생성
    if (currentLocation) {
      // 위도/경도 값이 숫자인지 확인 (문자열일 수 있으므로 Number로 감싸기)
      const lat = Number(currentLocation.lat);
      const lng = Number(currentLocation.lng);

      if (!isNaN(lat) && !isNaN(lng)) {
        const coords = new window.kakao.maps.LatLng(lat, lng);

        const marker = new window.kakao.maps.Marker({
          position: coords,
          map: map,
        });

        markersRef.current.push(marker);

        // 지도를 내 위치로 부드럽게 이동
        map.panTo(coords);
        console.log("내 위치 마커 생성 완료:", lat, lng);
      } else {
        console.warn("유효하지 않은 좌표 값입니다:", currentLocation);
      }
    }

    const markers = [
      ...places,
      ...recommendations.map((point) => ({
        ...point,
        placeName: `${point.stationName} (공평한 모임 장소 후보)`,
      })),
    ];
    markers.forEach((place) => {
      const lat = Number(place.lat);
      const lng = Number(place.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        const coords = new window.kakao.maps.LatLng(lat, lng);
        const marker = new window.kakao.maps.Marker({
          position: coords,
          map,
          title: place.placeName || place.stationName,
        });

        window.kakao.maps.event.addListener(marker, 'click', () => {
          map.panTo(coords);
        });
        markersRef.current.push(marker);
      }
    });
  }, [currentLocation, mapReady, places, recommendations]);

  // 3. 특정 장소 선택 시 이동
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!mapReady || !map || !window.kakao || !selectedPlace) return;

    const lat = Number(selectedPlace.lat);
    const lng = Number(selectedPlace.lng);
    if (!isNaN(lat) && !isNaN(lng)) {
      const moveLatLon = new window.kakao.maps.LatLng(lat, lng);
      map.panTo(moveLatLon);
    }
  }, [mapReady, selectedPlace]);

  return (
      <>
        <div ref={mapRef} className="map-canvas" />
        {error && <div className="map-error">지도를 불러오지 못했습니다: {error}</div>}
      </>
  );
}