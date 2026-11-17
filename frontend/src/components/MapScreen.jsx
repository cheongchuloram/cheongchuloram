
import { useState } from "react";
import MapView from "./MapView";
import RoomCard from "./RoomCard";
import LocationModal from "./LocationModal";
import { getAddressFromCoords } from "../services/kakaoMapService";
import { findBalancedMeetingPoints } from "../services/transitMeetingService";
import "./MapScreen.css";

// 임시 참가자 데이터
const initialMembers = [
    {
        name: "김민지 (나)",
        color: "#f4a6a6",
        address: "OO구 OO로 OO-OO",
        me: true,
        lat: null,
        lng: null,
    },
    {
        name: "박민수",
        color: "#f6c9a0",
        address: "OO구 OO로 OO-OO",
        lat: null,
        lng: null,
    },
    {
        name: "배준한",
        color: "#f7e27a",
        address: "OO구 OO로 OO-OO",
        lat: null,
        lng: null,
    },
    {
        name: "김길규",
        color: "#b5e08a",
        address: "OO구 OO로 OO-OO",
        lat: null,
        lng: null,
    },
    {
        name: "윤나영",
        color: "#7fdce3",
        address: "OO구 OO로 OO-OO",
        lat: null,
        lng: null,
    },
];

export default function MapScreen() {
    // 위치 설정 모달
    const [isLocationOpen, setIsLocationOpen] = useState(false);

    // 참가자 목록
    const [members, setMembers] = useState(initialMembers);

    // 지도 관련 상태
    const [places, setPlaces] = useState([]);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [selectedPlace, setSelectedPlace] = useState(null);

    // 수정할 참가자
    const [selectedMemberName, setSelectedMemberName] = useState(null);

    // 대중교통 추천 관련 상태
    const [meetingPoints, setMeetingPoints] = useState([]);
    const [calculationError, setCalculationError] = useState("");
    const [isCalculating, setIsCalculating] = useState(false);

    // 지환이의 지도 직접 위치 지정 기능 복구
    const [isSelectingLocation, setIsSelectingLocation] = useState(false);

    // 출발지가 변경되면 이전 추천 결과 초기화
    const resetMeetingPoints = () => {
        setMeetingPoints([]);
        setCalculationError("");
    };

    // 참가자별 출발지 변경 버튼
    const handleChangeLocation = (memberName) => {
        setSelectedMemberName(memberName);
        setIsLocationOpen(true);
    };

    // 위치 설정 모달 닫기
    const handleCloseLocation = () => {
        setIsLocationOpen(false);
        setSelectedMemberName(null);
    };

    // 위치 설정 모달에서 출발지 확정
    const handleConfirmLocation = (locationData) => {
        if (
            !locationData ||
            locationData.lat == null ||
            locationData.lng == null ||
            !Number.isFinite(Number(locationData.lat)) ||
            !Number.isFinite(Number(locationData.lng)) ||
            !selectedMemberName
        ) {
            alert("위치를 먼저 선택해주세요.");
            return;
        }

        const lat = Number(locationData.lat);
        const lng = Number(locationData.lng);

        const selectedMember = members.find(
            (member) => member.name === selectedMemberName
        );

        setMembers((prevMembers) =>
            prevMembers.map((member) =>
                member.name === selectedMemberName
                    ? {
                        ...member,
                        address: locationData.address || "선택한 위치",
                        lat,
                        lng,
                    }
                    : member
            )
        );

        if (selectedMember?.me) {
            const updatedLocation = {
                ...locationData,
                lat,
                lng,
            };

            setCurrentLocation(updatedLocation);
            setSelectedPlace(updatedLocation);
        }

        resetMeetingPoints();
        handleCloseLocation();
    };

    // 지환이 기능: 지도 클릭으로 직접 출발지 지정
    const handleMapClick = async ({ lat, lng }) => {
        if (!isSelectingLocation || isCalculating) return;

        if (
            !Number.isFinite(Number(lat)) ||
            !Number.isFinite(Number(lng))
        ) {
            return;
        }

        let address = "직접 선택한 위치";

        try {
            const result = await getAddressFromCoords(lat, lng);
            if (result) {
                address = result;
            }
        } catch (error) {
            console.error("주소 변환 실패:", error);
        }

        const confirmed = window.confirm(
            `[${address}]\n이 위치를 내 출발지로 설정하시겠습니까?`
        );

        if (!confirmed) return;

        const clickedLocation = {
            lat: Number(lat),
            lng: Number(lng),
            address,
        };

        // 지도 위치 업데이트
        setCurrentLocation(clickedLocation);
        setSelectedPlace(clickedLocation);

        // 본인의 출발지 정보 변경
        setMembers((prevMembers) =>
            prevMembers.map((member) =>
                member.me
                    ? {
                        ...member,
                        address,
                        lat: Number(lat),
                        lng: Number(lng),
                    }
                    : member
            )
        );

        // 기존 추천 결과 초기화
        resetMeetingPoints();

        // 위치 지정 모드 해제
        setIsSelectingLocation(false);
    };

    // 대중교통 기반 공평한 중간 지점 계산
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
                `출발지를 설정하지 않은 참가자: ${missingMembers
                    .map((member) => member.name)
                    .join(", ")}`
            );
            return;
        }

        setIsCalculating(true);
        setCalculationError("");
        setMeetingPoints([]);

        try {
            const results = await findBalancedMeetingPoints(members);
            setMeetingPoints(results);
        } catch (error) {
            setCalculationError(
                error.message ||
                "대중교통 추천 장소 계산에 실패했습니다."
            );
        } finally {
            setIsCalculating(false);
        }
    };

    return (
        <main className="map-screen">
            <MapView
                places={places}
                currentLocation={currentLocation}
                selectedPlace={selectedPlace}
                members={members}
                recommendations={meetingPoints}
                onMapClick={handleMapClick}
            />

            <div className="top-buttons">
                <button className="btn-home" type="button">
                    홈 화면으로
                </button>

                <button className="btn-exit" type="button">
                    방 나가기
                </button>
            </div>

            {/* 지도 직접 위치 지정 버튼 */}
            <div
                style={{
                    position: "absolute",
                    bottom: "30px",
                    right: "20px",
                    zIndex: 10,
                }}
            >
                <button
                    type="button"
                    disabled={isCalculating}
                    onClick={() =>
                        setIsSelectingLocation((prev) => !prev)
                    }
                    style={{
                        padding: "12px 18px",
                        backgroundColor: isSelectingLocation
                            ? "#ff4d4f"
                            : "#4f46e5",
                        color: "#fff",
                        border: "none",
                        borderRadius: "10px",
                        fontWeight: "bold",
                        cursor: isCalculating
                            ? "not-allowed"
                            : "pointer",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                        fontSize: "14px",
                    }}
                >
                    {isSelectingLocation
                        ? "📍 위치 지정 모드 ON (지도 클릭)"
                        : "🗺️ 지도로 위치 지정하기"}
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
                />
            )}
        </main>
    );
}
