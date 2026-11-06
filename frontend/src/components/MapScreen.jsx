
import { useState } from "react";
import MapView from "./MapView";
import RoomCard from "./RoomCard";
import LocationModal from "./LocationModal";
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
    // 1. 위치 설정 모달
    const [isLocationOpen, setIsLocationOpen] = useState(false);

    // 2. 참가자 목록
    const [members, setMembers] = useState(initialMembers);

    // 3. 카카오맵 관련 상태
    const [places, setPlaces] = useState([]);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [selectedPlace, setSelectedPlace] = useState(null);

    // 4. 위치를 수정할 참가자
    const [selectedMemberName, setSelectedMemberName] = useState(null);

    // 5. ODsay 추천 결과 관련 상태
    const [meetingPoints, setMeetingPoints] = useState([]);
    const [calculationError, setCalculationError] = useState("");
    const [isCalculating, setIsCalculating] = useState(false);

    // 참가자별 출발지 변경 버튼 클릭
    const handleChangeLocation = (memberName) => {
        setSelectedMemberName(memberName);
        setIsLocationOpen(true);
    };

    // 위치 설정 모달 닫기
    const handleCloseLocation = () => {
        setIsLocationOpen(false);
        setSelectedMemberName(null);
    };

    // 위치 설정 완료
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

        const selectedMember = members.find(
            (member) => member.name === selectedMemberName
        );

        // 선택한 참가자의 출발지 변경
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

        // 본인의 출발지를 변경한 경우 메인 지도에도 반영
        if (selectedMember?.me) {
            setCurrentLocation(locationData);
            setSelectedPlace(locationData);
        }

        // 출발지가 바뀌면 이전 추천 결과 초기화
        setMeetingPoints([]);
        setCalculationError("");

        handleCloseLocation();
    };

    // 공평한 모임 장소 계산
    const handleCalculate = async () => {
        if (isCalculating) return;

        // 출발지 좌표가 없는 참가자 확인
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
            // ODsay 추천 함수 실행
            const results = await findBalancedMeetingPoints(members);

            // 추천 결과 저장
            setMeetingPoints(results);
        } catch (error) {
            setCalculationError(
                error.message || "대중교통 추천 장소 계산에 실패했습니다."
            );
        } finally {
            setIsCalculating(false);
        }
    };

    return (
        <main className="map-screen">
            {/* 메인 카카오맵 */}
            <MapView
                places={places}
                currentLocation={currentLocation}
                selectedPlace={selectedPlace}
                recommendations={meetingPoints}
            />

            {/* 상단 버튼 */}
            <div className="top-buttons">
                <button className="btn-home" type="button">
                    홈 화면으로
                </button>

                <button className="btn-exit" type="button">
                    방 나가기
                </button>
            </div>

            {/* 참가자 목록 */}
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

            {/* 위치 설정 모달 */}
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
