import { useState } from "react";
import MapView from "./MapView";
import RoomCard from "./RoomCard";
import LocationModal from "./LocationModal";
import { findBalancedMeetingPoints } from "../services/transitMeetingService";
import { getAddressFromCoords } from "../services/kakaoMapService";
import "./MapScreen.css";

const initialMembers = [
    { name: "김민지 (나)", color: "#f4a6a6", address: "출발지를 설정해주세요", lat: null, lng: null, me: true },
    { name: "박민수", color: "#f6c9a0", address: "출발지를 설정해주세요", lat: null, lng: null },
    { name: "배준한", color: "#f7e27a", address: "출발지를 설정해주세요", lat: null, lng: null },
    { name: "김길규", color: "#b5e08a", address: "출발지를 설정해주세요", lat: null, lng: null },
    { name: "윤나영", color: "#7fdce3", address: "출발지를 설정해주세요", lat: null, lng: null },
];

export default function MapScreen() {
    const [isLocationOpen, setIsLocationOpen] = useState(false);
    const [places, setPlaces] = useState([]);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [selectedPlace, setSelectedPlace] = useState(null);
    const [members, setMembers] = useState(initialMembers);
    const [selectedMemberName, setSelectedMemberName] = useState(null);
    const [meetingPoints, setMeetingPoints] = useState([]);
    const [calculationError, setCalculationError] = useState("");
    const [isCalculating, setIsCalculating] = useState(false);
    const [isSelectingLocation, setIsSelectingLocation] = useState(false);

    const resetRecommendations = () => {
        setMeetingPoints([]);
        setCalculationError("");
    };

    const handleChangeLocation = (memberName) => {
        setSelectedMemberName(memberName);
        setIsLocationOpen(true);
    };

    const handleCloseLocation = () => {
        setIsLocationOpen(false);
        setSelectedMemberName(null);
    };

    const handleConfirmLocation = (locationData) => {
        if (
            !locationData ||
            !Number.isFinite(Number(locationData.lat)) ||
            !Number.isFinite(Number(locationData.lng)) ||
            locationData.lat == null ||
            locationData.lng == null ||
            !selectedMemberName
        ) {
            alert("위치를 먼저 선택해주세요.");
            return;
        }

        const selectedMember = members.find((member) => member.name === selectedMemberName);
        setMembers((prevMembers) =>
            prevMembers.map((member) =>
                member.name === selectedMemberName
                    ? {
                        ...member,
                        address: locationData.address || "선택한 위치",
                        lat: Number(locationData.lat),
                        lng: Number(locationData.lng),
                    }
                    : member
            )
        );

        if (selectedMember?.me) {
            setCurrentLocation(locationData);
            setSelectedPlace(locationData);
        }

        resetRecommendations();
        handleCloseLocation();
    };

    const handleCalculate = async () => {
        if (isCalculating) return;

        const missingMembers = members.filter(
            (member) =>
                member.lat == null ||
                member.lng == null ||
                !Number.isFinite(Number(member.lat)) ||
                !Number.isFinite(Number(member.lng))
        );

        if (missingMembers.length > 0) {
            setCalculationError(
                `출발지를 설정하지 않은 참가자: ${missingMembers.map((member) => member.name).join(", ")}`
            );
            return;
        }

        setIsCalculating(true);
        setCalculationError("");
        setMeetingPoints([]);

        try {
            setMeetingPoints(await findBalancedMeetingPoints(members));
        } catch (error) {
            setCalculationError(error.message || "대중교통 추천 장소 계산에 실패했습니다.");
        } finally {
            setIsCalculating(false);
        }
    };

    const handleMapClick = async ({ lat, lng }) => {
        if (!isSelectingLocation) return;

        try {
            const address = await getAddressFromCoords(lat, lng);
            const confirmed = window.confirm(`[${address}]\n이 위치를 내 출발지로 설정하시겠습니까?`);
            if (!confirmed) return;

            const clickedLocation = { lat, lng, address };
            setCurrentLocation(clickedLocation);
            setSelectedPlace(clickedLocation);
            setMembers((prevMembers) =>
                prevMembers.map((member) =>
                    member.me ? { ...member, address, lat, lng } : member
                )
            );
            setIsSelectingLocation(false);
            resetRecommendations();
        } catch (error) {
            console.error("선택한 위치의 주소를 확인하지 못했습니다.", error);
            const confirmed = window.confirm("주소를 확인하지 못했습니다. 이 좌표를 내 출발지로 설정하시겠습니까?");
            if (!confirmed) return;

            const clickedLocation = { lat, lng, address: "직접 선택한 위치" };
            setCurrentLocation(clickedLocation);
            setSelectedPlace(clickedLocation);
            setMembers((prevMembers) =>
                prevMembers.map((member) =>
                    member.me ? { ...member, address: clickedLocation.address, lat, lng } : member
                )
            );
            setIsSelectingLocation(false);
            resetRecommendations();
        }
    };

    return (
        <main className="map-screen">
            <MapView
                places={places}
                currentLocation={currentLocation}
                selectedPlace={selectedPlace}
                members={members}
                onMapClick={handleMapClick}
            />

            <div className="top-buttons">
                <button className="btn-home" type="button">홈 화면으로</button>
                <button className="btn-exit" type="button">방 나가기</button>
            </div>

            <div style={{ position: "absolute", bottom: "30px", right: "20px", zIndex: 10 }}>
                <button
                    type="button"
                    onClick={() => setIsSelectingLocation((isSelecting) => !isSelecting)}
                    style={{
                        padding: "12px 18px",
                        backgroundColor: isSelectingLocation ? "#ff4d4f" : "#4f46e5",
                        color: "#fff",
                        border: "none",
                        borderRadius: "10px",
                        fontWeight: "bold",
                        cursor: "pointer",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                        fontSize: "14px",
                    }}
                >
                    {isSelectingLocation ? "📍 위치 지정 모드 ON (지도 클릭)" : "🗺️ 지도로 위치 지정하기"}
                </button>
            </div>

            <RoomCard
                title="민지 생일파티 🎂"
                code="123135"
                members={members}
                meetingPoints={meetingPoints}
                calculationError={calculationError}
                isCalculating={isCalculating}
                onChangeLocation={handleChangeLocation}
                onCalculate={handleCalculate}
                onSelectMeetingPoint={setSelectedPlace}
            />

            {isLocationOpen && (
                <LocationModal
                    onClose={handleCloseLocation}
                    onConfirm={handleConfirmLocation}
                    setPlaces={setPlaces}
                    setCurrentLocation={setCurrentLocation}
                />
            )}
        </main>
    );
}
