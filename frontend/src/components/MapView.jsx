import { useEffect, useRef, useState } from "react";
import { loadKakaoMaps } from "../services/kakaoMapService";
import "./MapView.css";

export default function MapView({ currentLocation, places = [], selectedPlace, members = [], onMapClick }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const [error, setError] = useState("");

  // 최신 onMapClick 함수를 담아두는 ref (클로저 문제 방지)
  const onMapClickRef = useRef(onMapClick);
  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

  // 1. 지도 최초 초기화 (최초 1회)
  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      try {
        const kakao = await loadKakaoMaps();

        if (cancelled || !mapRef.current) return;
        if (mapInstanceRef.current) return; // 중복 생성 방지

        const initialLat = currentLocation ? Number(currentLocation.lat) : 37.642952;
        const initialLng = currentLocation ? Number(currentLocation.lng) : 127.105476;

        const options = {
          center: new kakao.maps.LatLng(initialLat, initialLng),
          level: 4,
        };

        const map = new kakao.maps.Map(mapRef.current, options);
        mapInstanceRef.current = map;

        // 지도를 클릭하면 항상 최신 ref를 통해 부모의 onMapClick 호출
        kakao.maps.event.addListener(map, 'click', (mouseEvent) => {
          const latlng = mouseEvent.latLng;
          const clickedLat = latlng.getLat();
          const clickedLng = latlng.getLng();

          if (onMapClickRef.current) {
            onMapClickRef.current({ lat: clickedLat, lng: clickedLng });
          }
        });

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

  // 2. 단일 마커 렌더링 및 위치 이동
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !window.kakao || !window.kakao.maps || !currentLocation) return;

    const lat = Number(currentLocation.lat);
    const lng = Number(currentLocation.lng);

    if (!isNaN(lat) && !isNaN(lng)) {
      const coords = new window.kakao.maps.LatLng(lat, lng);

      if (markerRef.current) {
        markerRef.current.setMap(null);
      }

      const newMarker = new window.kakao.maps.Marker({
        position: coords,
        map: map,
      });

      markerRef.current = newMarker;
      map.panTo(coords);
    }
  }, [currentLocation]);

  // 3. 특정 장소 선택 시 이동
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !window.kakao || !selectedPlace) return;

    const lat = Number(selectedPlace.lat !== undefined ? selectedPlace.lat : selectedPlace.latitude);
    const lng = Number(selectedPlace.lng !== undefined ? selectedPlace.lng : selectedPlace.longitude);

    if (!isNaN(lat) && !isNaN(lng)) {
      const moveLatLon = new window.kakao.maps.LatLng(lat, lng);
      map.panTo(moveLatLon);
    }
  }, [selectedPlace]);

  return (
      <>
        <div ref={mapRef} className="map-canvas" />
        {error && <div className="map-error">지도가 불러오지 못했습니다: {error}</div>}
      </>
  );
}