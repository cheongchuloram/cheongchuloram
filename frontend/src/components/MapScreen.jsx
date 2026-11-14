import { useState } from "react";
import MapView from "./MapView";
import RoomCard from "./RoomCard";
import LocationModal from "./LocationModal";
import { getAddressFromCoords } from "../services/kakaoMapService";
import "./MapScreen.css";
import { validateSeoulLocation } from "../utils/seoulRange";

const initialMembers = [
    { name: "김민지 (나)", color: "#f4a6a6", address: "OO구 OO로 OO-OO", lat: 37.642952, lng: 127.105476, me: true },
    { name: "박민수", color: "#f6c9a0", address: "OO구 OO로 OO-OO", lat: 37.65, lng: 127.11 },
    { name: "배준한", color: "#f7e27a", address: "OO구 OO로 OO-OO", lat: 37.63, lng: 127.09 },
    { name: "김길규", color: "#b5e08a", address: "OO구 OO로 OO-OO", lat: 37.62, lng: 127.12 },
    { name: "윤나영", color: "#7fdce3", address: "OO구 OO로 OO-OO", lat: 37.66, lng: 127.08 },
];

export default function MapScreen() {
    const [isLocationOpen, setIsLocationOpen] = useState(false);

    const [places, setPlaces] = useState([]);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [selectedPlace, setSelectedPlace] = useState(null);
    const [members, setMembers] = useState(initialMembers);

    // 💡 [추가] 위치 지정 모드 활성화 상태 (기본값: false)
    const [isSelectingLocation, setIsSelectingLocation] = useState(false);

    const handleConfirmLocation = async (locationData) => {
        if (locationData) {
            // address는 넘기지 않는다: "현재 위치" 같은 대체 문구가 들어올 수 있어서
            // 서울 여부는 좌표로 주소를 다시 조회해서 판단한다
            const check = await validateSeoulLocation({
                lat: locationData.lat,
                lng: locationData.lng,
            });
            if (!check.ok) {
                alert(check.message);
                return; // 모달은 열어둔 채로 다시 선택하게 한다
            }

            setCurrentLocation(locationData);

            setMembers((prevMembers) =>
                prevMembers.map((m) =>
                    m.me ? { ...m, address: locationData.address || "선택된 위치", lat: locationData.lat, lng: locationData.lng } : m
                )
            );
        }
        setIsLocationOpen(false);
    };

    // 💡 위치 지정 모드가 켜져 있을 때만 지도를 클릭해 위치를 바꿀 수 있음
    const handleMapClick = async ({ lat, lng }) => {
        if (!isSelectingLocation) return; // 모드가 꺼져 있으면 무시

        try {
            const address = await getAddressFromCoords(lat, lng);

            const check = await validateSeoulLocation({ lat, lng, address });
            if (!check.ok) {
                alert(check.message);
                return;
            }

            const confirmed = window.confirm(`[${address}]\n이 위치를 내 출발지로 설정하시겠습니까?`);

            if (confirmed) {
                const clickedLocation = { lat, lng, address };
                setCurrentLocation(clickedLocation);

                setMembers((prevMembers) =>
                    prevMembers.map((m) =>
                        m.me ? { ...m, address: address, lat: lat, lng: lng } : m
                    )
                );

                // 설정이 완료되면 모드 자동 해제 (원하시면 제거하셔도 됩니다)
                setIsSelectingLocation(false);
            }
        } catch (err) {
            // 주소 변환 실패: 좌표만으로 서울 범위 검증
            const check = await validateSeoulLocation({ lat, lng });
            if (!check.ok) {
                alert(check.message);
                return;
            }

            const confirmed = window.confirm(`[직접 선택한 위치]\n이 위치를 내 출발지로 설정하시겠습니까?`);
            if (confirmed) {
                const clickedLocation = { lat, lng, address: "직접 선택한 위치" };
                setCurrentLocation(clickedLocation);
                setMembers((prevMembers) =>
                    prevMembers.map((m) =>
                        m.me ? { ...m, address: "직접 선택한 위치", lat: lat, lng: lng } : m
                    )
                );
                setIsSelectingLocation(false);
            }
        }
    };

    return (
        <main className="map-screen">
            <MapView
                places={places}
                currentLocation={currentLocation}
                selectedPlace={selectedPlace}
                members={members}
                onSelectPlace={setSelectedPlace}
                onMapClick={handleMapClick}
            />

            <div className="top-buttons">
                <button className="btn-home">홈 화면으로</button>
                <button className="btn-exit">방 나가기</button>
            </div>

            {/* 💡 [추가] 우측 하단에 배치된 위치 지정 모드 토글 버튼 */}
            <div style={{ position: "absolute", bottom: "30px", right: "20px", zIndex: 10 }}>
                <button
                    onClick={() => setIsSelectingLocation(!isSelectingLocation)}
                    style={{
                        padding: "12px 18px",
                        backgroundColor: isSelectingLocation ? "#ff4d4f" : "#4f46e5",
                        color: "#fff",
                        border: "none",
                        borderRadius: "10px",
                        fontWeight: "bold",
                        cursor: "pointer",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                        fontSize: "14px"
                    }}
                >
                    {isSelectingLocation ? "📍 위치 지정 모드 ON (지도 클릭)" : "🗺️ 지도로 위치 지정하기"}
                </button>
            </div>

            <RoomCard
                title="민지 생일파티 🎂"
                code="123135"
                members={members}
                onChangeLocation={() => setIsLocationOpen(true)}
                onCalculate={() => {}}
            />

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