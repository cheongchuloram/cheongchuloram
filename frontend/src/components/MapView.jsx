import { useEffect, useRef, useState } from "react";
import { loadKakaoMaps } from "../services/kakaoMapService";
import "./MapView.css";

export default function MapView({
                                  currentLocation,
                                  places = [],
                                  selectedPlace,
                                  members = [],
                                  recommendations = [],
                                  onMapClick
                                }) {  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const recommendationMarkersRef = useRef([]);
  const recommendationInfoWindowsRef = useRef([]);
  const [mapReady, setMapReady] = useState(false);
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
        setMapReady(true);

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
  // 4. 추천 결과 지도 마커 및 정보창 표시
  useEffect(() => {
    const map = mapInstanceRef.current;
    const kakao = window.kakao;

    if (!mapReady || !map || !kakao?.maps) return;

    // 이전 추천 결과 마커 제거
    recommendationInfoWindowsRef.current.forEach((infoWindow) => {
      infoWindow.close();
    });

    recommendationMarkersRef.current.forEach((marker) => {
      marker.setMap(null);
    });

    recommendationInfoWindowsRef.current = [];
    recommendationMarkersRef.current = [];

    const bounds = new kakao.maps.LatLngBounds();
    let validCount = 0;

    recommendations.forEach((point, index) => {
      const lat = Number(point.lat ?? point.latitude);
      const lng = Number(point.lng ?? point.longitude);

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const position = new kakao.maps.LatLng(lat, lng);

      const placeName = point.stationName ?? `추천 장소 ${index + 1}`;

      const marker = new kakao.maps.Marker({
        map,
        position,
        title: `추천 장소 ${index + 1}`,
      });

      // HTML 삽입 없이 안전하게 정보창 내용 구성

      const infoContent = document.createElement("div");

      infoContent.style.padding = "12px 16px";
      infoContent.style.fontSize = "13px";
      infoContent.style.lineHeight = "1.7";
      infoContent.style.minWidth = "180px";

      // 1. 추천 역 이름
      const stationElement = document.createElement("strong");
      stationElement.textContent = placeName;

      // 2. 평균 이동 시간
      const averageElement = document.createElement("div");
      averageElement.textContent =
          `평균 이동 시간: ${point.averageMinutes}분`;

      // 3. 이동 시간 편차
      const spreadElement = document.createElement("div");
      spreadElement.textContent =
          `이동 시간 편차: ${point.timeSpreadMinutes}분`;

      // 정보창에 모든 요소 추가
      infoContent.append(
          stationElement,
          averageElement,
          spreadElement
      );

      const infoWindow = new kakao.maps.InfoWindow({
        content: infoContent,
        removable: true,
      });

      kakao.maps.event.addListener(marker, "click", () => {
        recommendationInfoWindowsRef.current.forEach((window) => {
          window.close();
        });

        infoWindow.open(map, marker);
      });

      recommendationMarkersRef.current.push(marker);
      recommendationInfoWindowsRef.current.push(infoWindow);

      bounds.extend(position);
      validCount++;
    });

    // 추천 결과가 있으면 모든 추천 마커가 보이도록 지도 조정
    if (validCount > 0) {
      map.setBounds(bounds);
    }

    return () => {
      recommendationInfoWindowsRef.current.forEach((infoWindow) => {
        infoWindow.close();
      });

      recommendationMarkersRef.current.forEach((marker) => {
        marker.setMap(null);
      });

      recommendationInfoWindowsRef.current = [];
      recommendationMarkersRef.current = [];
    };
  }, [recommendations, mapReady]);
  return (
      <>
        <div ref={mapRef} className="map-canvas" />
        {error && <div className="map-error">지도가 불러오지 못했습니다: {error}</div>}
      </>
  );
}