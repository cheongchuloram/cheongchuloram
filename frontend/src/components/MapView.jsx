import { useEffect, useRef, useState } from "react";
import { loadKakaoMaps } from "../services/kakaoMapService";
import "./MapView.css";

export default function MapView({
    currentLocation,
    places = [],
    selectedPlace,
    members = [],
    recommendations = [],
    selectedMeetingPoint,
    confirmedAppointmentPlace,
    recommendedPlaces = [],
    selectedRecommendedPlace,
    categoryIcon = "📍",
    onSelectRecommendedPlace,
    onMapClick,
}) {
    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const markerRef = useRef(null);
    const appointmentMarkerRef = useRef(null);
    const appointmentOverlayRef = useRef(null);

    const recommendationMarkersRef = useRef([]);
    const recommendationInfoWindowsRef = useRef([]);

    const [mapReady, setMapReady] = useState(false);
    const [error, setError] = useState("");

    const onMapClickRef = useRef(onMapClick);
    const onSelectRecommendedPlaceRef = useRef(onSelectRecommendedPlace);

    useEffect(() => {
        onMapClickRef.current = onMapClick;
    }, [onMapClick]);

    useEffect(() => {
        onSelectRecommendedPlaceRef.current = onSelectRecommendedPlace;
    }, [onSelectRecommendedPlace]);

    // 1. 지도 초기화
    useEffect(() => {
        let cancelled = false;

        async function initMap() {
            try {
                const kakao = await loadKakaoMaps();

                if (cancelled || !mapRef.current) return;
                if (mapInstanceRef.current) return;

                const initialLat = currentLocation
                    ? Number(currentLocation.lat)
                    : 37.642952;

                const initialLng = currentLocation
                    ? Number(currentLocation.lng)
                    : 127.105476;

                const map = new kakao.maps.Map(mapRef.current, {
                    center: new kakao.maps.LatLng(initialLat, initialLng),
                    level: 4,
                });

                mapInstanceRef.current = map;
                setMapReady(true);

                kakao.maps.event.addListener(map, "click", (mouseEvent) => {
                    const latlng = mouseEvent.latLng;

                    onMapClickRef.current?.({
                        lat: latlng.getLat(),
                        lng: latlng.getLng(),
                    });
                });
            } catch (err) {
                if (!cancelled) {
                    setError(err.message || "지도를 불러오지 못했습니다.");
                    console.error("지도 불러오기 실패:", err);
                }
            }
        }

        initMap();

        return () => {
            cancelled = true;
        };
    }, []);

    // 2. 현재 위치 마커
    useEffect(() => {
        const map = mapInstanceRef.current;
        const kakao = window.kakao;

        if (!mapReady || !map || !kakao?.maps || !currentLocation) {
            return;
        }

        const lat = Number(currentLocation.lat);
        const lng = Number(currentLocation.lng);

        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        const position = new kakao.maps.LatLng(lat, lng);

        if (markerRef.current) {
            markerRef.current.setMap(null);
        }

        markerRef.current = new kakao.maps.Marker({
            position,
            map,
        });

        map.panTo(position);
    }, [currentLocation, mapReady]);

    // 3. 선택한 장소로 지도 이동
    useEffect(() => {
        const map = mapInstanceRef.current;
        const kakao = window.kakao;

        if (!mapReady || !map || !kakao?.maps || !selectedPlace) {
            return;
        }

        const lat = Number(selectedPlace.lat ?? selectedPlace.latitude);
        const lng = Number(selectedPlace.lng ?? selectedPlace.longitude);

        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        map.panTo(new kakao.maps.LatLng(lat, lng));
    }, [selectedPlace, mapReady]);

    // 방장이 최종 확정한 장소를 일반 참여자의 지도에 자동 표시.
    // 저장된 장소 좌표가 바뀌거나 처음 방에 들어왔을 때 이동한다.
    useEffect(() => {
        const map = mapInstanceRef.current;
        const kakao = window.kakao;

        if (appointmentMarkerRef.current) {
            appointmentMarkerRef.current.setMap(null);
            appointmentMarkerRef.current = null;
        }
        if (appointmentOverlayRef.current) {
            appointmentOverlayRef.current.setMap(null);
            appointmentOverlayRef.current = null;
        }

        if (!mapReady || !map || !kakao?.maps || !confirmedAppointmentPlace) return;

        const lat = Number(confirmedAppointmentPlace.latitude);
        const lng = Number(confirmedAppointmentPlace.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        const position = new kakao.maps.LatLng(lat, lng);
        map.setLevel(3);
        map.panTo(position);

        appointmentMarkerRef.current = new kakao.maps.Marker({
            map,
            position,
            title: confirmedAppointmentPlace.placeName || "확정된 약속 장소",
        });

        const label = document.createElement("div");
        label.className = "map-center-label";
        label.textContent = `📍 약속 장소: ${confirmedAppointmentPlace.placeName || "확정된 장소"}`;

        appointmentOverlayRef.current = new kakao.maps.CustomOverlay({
            map,
            position,
            content: label,
            yAnchor: 1.8,
            zIndex: 10,
        });

        return () => {
            if (appointmentMarkerRef.current) {
                appointmentMarkerRef.current.setMap(null);
                appointmentMarkerRef.current = null;
            }
            if (appointmentOverlayRef.current) {
                appointmentOverlayRef.current.setMap(null);
                appointmentOverlayRef.current = null;
            }
        };
    }, [
        mapReady,
        confirmedAppointmentPlace?.latitude,
        confirmedAppointmentPlace?.longitude,
        confirmedAppointmentPlace?.placeName,
    ]);

    // 4. 공평한 중간 지점 추천 마커
    useEffect(() => {
        const map = mapInstanceRef.current;
        const kakao = window.kakao;

        if (!mapReady || !map || !kakao?.maps) return;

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

            if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
                return;
            }

            const position = new kakao.maps.LatLng(lat, lng);

            const marker = new kakao.maps.Marker({
                map,
                position,
                title: point.stationName ?? `추천 장소 ${index + 1}`,
            });

            const infoContent = document.createElement("div");
            infoContent.style.padding = "12px 16px";
            infoContent.style.fontSize = "13px";
            infoContent.style.lineHeight = "1.7";
            infoContent.style.minWidth = "180px";

            const stationElement = document.createElement("strong");
            stationElement.textContent =
                point.stationName ?? `추천 장소 ${index + 1}`;

            const averageElement = document.createElement("div");
            averageElement.textContent = `평균 이동 시간: ${point.averageMinutes}분`;

            const spreadElement = document.createElement("div");
            spreadElement.textContent = `이동 시간 편차: ${point.timeSpreadMinutes}분`;

            infoContent.append(stationElement, averageElement, spreadElement);

            const infoWindow = new kakao.maps.InfoWindow({
                content: infoContent,
                removable: true,
            });

            kakao.maps.event.addListener(marker, "click", () => {
                recommendationInfoWindowsRef.current.forEach((iw) => {
                    iw.close();
                });

                infoWindow.open(map, marker);
            });

            recommendationMarkersRef.current.push(marker);
            recommendationInfoWindowsRef.current.push(infoWindow);

            bounds.extend(position);
            validCount++;
        });

        if (validCount > 0) {
            map.setBounds(bounds);
        }

        return () => {
            recommendationInfoWindowsRef.current.forEach((iw) => {
                iw.close();
            });

            recommendationMarkersRef.current.forEach((marker) => {
                marker.setMap(null);
            });

            recommendationInfoWindowsRef.current = [];
            recommendationMarkersRef.current = [];
        };
    }, [recommendations, mapReady]);

    // 5. 선택한 중간 지점 이름 라벨
    useEffect(() => {
        const map = mapInstanceRef.current;
        const kakao = window.kakao;

        if (!mapReady || !map || !kakao?.maps || !selectedMeetingPoint) {
            return;
        }

        const lat = Number(
            selectedMeetingPoint.lat ?? selectedMeetingPoint.latitude
        );
        const lng = Number(
            selectedMeetingPoint.lng ?? selectedMeetingPoint.longitude
        );

        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        const label = document.createElement("div");
        label.className = "map-center-label";
        label.textContent = selectedMeetingPoint.stationName ?? "중간 지점";

        const overlay = new kakao.maps.CustomOverlay({
            position: new kakao.maps.LatLng(lat, lng),
            content: label,
            yAnchor: -0.25,
            zIndex: 4,
        });

        overlay.setMap(map);

        return () => {
            overlay.setMap(null);
        };
    }, [selectedMeetingPoint, mapReady]);

    // 6. 주변 추천 장소 라벨 마커 (이름 말풍선)
    useEffect(() => {
        const map = mapInstanceRef.current;
        const kakao = window.kakao;

        if (!mapReady || !map || !kakao?.maps) return;

        const overlays = [];

        recommendedPlaces.forEach((place) => {
            const lat = Number(place.lat);
            const lng = Number(place.lng);

            if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
                return;
            }

            const isSelected = selectedRecommendedPlace?.id === place.id;

            const pill = document.createElement("button");
            pill.type = "button";
            pill.className = isSelected
                ? "map-place-pill selected"
                : "map-place-pill";

            const iconElement = document.createElement("span");
            iconElement.textContent = categoryIcon;

            const nameElement = document.createElement("span");
            nameElement.textContent = place.placeName;

            pill.append(iconElement, nameElement);

            pill.addEventListener("click", (event) => {
                event.stopPropagation();
                onSelectRecommendedPlaceRef.current?.(place);
            });

            const overlay = new kakao.maps.CustomOverlay({
                position: new kakao.maps.LatLng(lat, lng),
                content: pill,
                yAnchor: 1.25,
                zIndex: isSelected ? 6 : 3,
                clickable: true,
            });

            overlay.setMap(map);
            overlays.push(overlay);
        });

        return () => {
            overlays.forEach((overlay) => overlay.setMap(null));
        };
    }, [recommendedPlaces, selectedRecommendedPlace?.id, categoryIcon, mapReady]);

    return (
        <>
            <div ref={mapRef} className="map-canvas" />

            {error && (
                <div className="map-error">
                    지도가 불러오지 못했습니다: {error}
                </div>
            )}
        </>
    );
}