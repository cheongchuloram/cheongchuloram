import { useState } from "react";
import MapView from "./MapView";
import RoomCard from "./RoomCard";
import LocationModal from "./LocationModal";
import { findBalancedMeetingPoints } from "../services/transitMeetingService";
import "./MapScreen.css";

const initialMembers = [
    { name: "김민지 (나)", color: "#f4a6a6", address: "출발지 미등록", me: true },
    { name: "박민수", color: "#f6c9a0", address: "출발지 미등록" },
    { name: "배준한", color: "#f7e27a", address: "출발지 미등록" },
    { name: "김길규", color: "#b5e08a", address: "출발지 미등록" },
    { name: "윤나영", color: "#7fdce3", address: "출발지 미등록" },
];

export default function MapScreen() {
    const [isLocationOpen, setIsLocationOpen] = useState(false);
    const [editingMemberName, setEditingMemberName] = useState(null);
    const [places, setPlaces] = useState([]);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [selectedPlace, setSelectedPlace] = useState(null);
    const [members, setMembers] = useState(initialMembers);
    const [meetingPoints, setMeetingPoints] = useState([]);
    const [isCalculating, setIsCalculating] = useState(false);
    const [calculationError, setCalculationError] = useState("");

    const handleConfirmLocation = (locationData) => {
        if (locationData && editingMemberName) {
            const updatedLocation = {
                lat: Number(locationData.lat),
                lng: Number(locationData.lng),
                address: locationData.address || "선택한 위치",
            };
            setMembers((previous) => previous.map((member) =>
                member.name === editingMemberName
                    ? { ...member, ...updatedLocation }
                    : member,
            ));
            if (members.find((member) => member.name === editingMemberName)?.me) {
                setCurrentLocation(updatedLocation);
            }
            setMeetingPoints([]);
            setCalculationError("");
        }
        setIsLocationOpen(false);
        setEditingMemberName(null);
    };

    const handleCalculate = async () => {
        setCalculationError("");
        setMeetingPoints([]);
        const missingMembers = members.filter((member) =>
            !Number.isFinite(member.lat) || !Number.isFinite(member.lng),
        );
        if (missingMembers.length > 0) {
            setCalculationError(
                `먼저 모든 참가자의 출발지를 등록해 주세요: ${missingMembers.map((member) => member.name).join(", ")}`,
            );
            return;
        }

        setIsCalculating(true);
        try {
            const results = await findBalancedMeetingPoints(members);
            setMeetingPoints(results);
            if (results.length > 0) {
                setSelectedPlace({
                    id: `meeting-${results[0].stationName}`,
                    placeName: results[0].stationName,
                    lat: results[0].lat,
                    lng: results[0].lng,
                });
            }
        } catch (error) {
            setCalculationError(error.message || "대중교통 경로 계산에 실패했습니다.");
        } finally {
            setIsCalculating(false);
        }
    };

    const handleSelectMeetingPoint = (meetingPoint) => {
        setSelectedPlace({
            id: `meeting-${meetingPoint.stationName}`,
            placeName: meetingPoint.stationName,
            lat: meetingPoint.lat,
            lng: meetingPoint.lng,
        });
    };

    const openLocationModal = (memberName) => {
        setEditingMemberName(memberName);
        setIsLocationOpen(true);
    };

    return (
        <main className="map-screen">
            <MapView
                places={places}
                recommendations={meetingPoints}
                currentLocation={currentLocation}
                selectedPlace={selectedPlace}
                onSelectPlace={setSelectedPlace}
            />

            <div className="top-buttons">
                <button className="btn-home">홈 화면으로</button>
                <button className="btn-exit">방 나가기</button>
            </div>

            <RoomCard
                title="민지 생일파티 🎂"
                code="123135"
                members={members}
                meetingPoints={meetingPoints}
                calculationError={calculationError}
                isCalculating={isCalculating}
                onChangeLocation={openLocationModal}
                onCalculate={handleCalculate}
                onSelectMeetingPoint={handleSelectMeetingPoint}
            />

            {isLocationOpen && (
                <LocationModal
                    onClose={() => {
                        setIsLocationOpen(false);
                        setEditingMemberName(null);
                    }}
                    onConfirm={handleConfirmLocation}
                    setPlaces={setPlaces}
                    initialLocation={members.find((member) => member.name === editingMemberName)}
                />
            )}
        </main>
    );
}
