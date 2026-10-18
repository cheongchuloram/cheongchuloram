import { useState } from "react";
import MapView from "./MapView";
import RoomCard from "./RoomCard";
import LocationModal from "./LocationModal";
import "./MapScreen.css";

const initialMembers = [
    { name: "김민지 (나)", color: "#f4a6a6", address: "OO구 OO로 OO-OO", me: true },
    { name: "박민수", color: "#f6c9a0", address: "OO구 OO로 OO-OO" },
    { name: "배준한", color: "#f7e27a", address: "OO구 OO로 OO-OO" },
    { name: "김길규", color: "#b5e08a", address: "OO구 OO로 OO-OO" },
    { name: "윤나영", color: "#7fdce3", address: "OO구 OO로 OO-OO" },
];

export default function MapScreen() {
    const [isLocationOpen, setIsLocationOpen] = useState(false);

    // 1. 과업 핵심: 상태(State) 통합 관리 (검색 결과, 내 위치, 선택된 장소, 멤버 리스트)
    const [places, setPlaces] = useState([]);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [selectedPlace, setSelectedPlace] = useState(null);
    const [members, setMembers] = useState(initialMembers);

    // 2. 모달에서 위치 확인 또는 현재 위치 설정 완료 시 실행되는 핸들러
    const handleConfirmLocation = (locationData) => {
        if (locationData) {
            setCurrentLocation(locationData);

            // 내(나)의 주소를 선택한 위치 주소로 업데이트하여 RoomCard에 반영
            setMembers((prevMembers) =>
                prevMembers.map((m) =>
                    m.me ? { ...m, address: locationData.address || "현재 위치" } : m
                )
            );
        }
        setIsLocationOpen(false);
    };

    return (
        <main className="map-screen">
            {/* 3. 지도 렌더링 영역: MapView에 상태 전달하여 마커 및 panTo 연동 */}
            <MapView
                places={places}
                currentLocation={currentLocation}
                selectedPlace={selectedPlace}
                onSelectPlace={setSelectedPlace}
            />

            {/* 팀원들이 구성해 둔 상단 버튼 영역 */}
            <div className="top-buttons">
                <button className="btn-home">홈 화면으로</button>
                <button className="btn-exit">방 나가기</button>
            </div>

            {/* 팀원들이 구성해 둔 방 정보 및 멤버 카드 영역 */}
            <RoomCard
                title="민지 생일파티 🎂"
                code="123135"
                members={members}
                onChangeLocation={() => setIsLocationOpen(true)}
                onCalculate={() => {}}
            />

            {/* 4. 위치 설정 모달: 모달 내부에서 검색 및 현재 위치(Geolocation) 기능 수행 */}
            {isLocationOpen && (
                <LocationModal
                    onClose={() => setIsLocationOpen(false)}
                    onConfirm={handleConfirmLocation}
                    setPlaces={setPlaces}
                    setCurrentLocation={setCurrentLocation}
                />
            )}
        </main>
    );
}