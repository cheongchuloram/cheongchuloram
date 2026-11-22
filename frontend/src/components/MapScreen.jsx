import { useCallback, useEffect, useState } from "react";
import MapView from "./MapView";
import RoomCard from "./RoomCard";
import LocationModal from "./LocationModal";
import AppointmentModal from "./AppointmentModal";
import { getAddressFromCoords } from "../services/kakaoMapService";
import { findBalancedMeetingPoints } from "../services/transitMeetingService";
import { validateSeoulLocation } from "../utils/seoulRange";
import { resolveDefaultAddressOrigin } from "../services/originService";
import "./MapScreen.css";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const MEMBER_COLORS = ["#f4a6a6", "#f6c9a0", "#f7e27a", "#b5e08a", "#7fdce3"];

function mapMembersFromApi(list) {
    if (!Array.isArray(list)) return [];

    return list.map((m, idx) => {
        const baseName = m.nickname || `참여자 ${idx + 1}`;
        const displayName = m.me ? `${baseName} (나)` : baseName;
        const hasCoords =
            m.lat != null &&
            m.lng != null &&
            Number.isFinite(Number(m.lat)) &&
            Number.isFinite(Number(m.lng));

        return {
            userId: m.userId,
            name: displayName,
            nickname: baseName,
            color: MEMBER_COLORS[idx % MEMBER_COLORS.length],
            address: hasCoords ? (m.address || "출발지 설정됨") : null,
            me: Boolean(m.me),
            isHost: Boolean(m.isHost),
            hasOrigin: typeof m.hasOrigin === "boolean" ? m.hasOrigin : hasCoords,
            lat: hasCoords ? Number(m.lat) : null,
            lng: hasCoords ? Number(m.lng) : null,
        };
    });
}

export default function MapScreen({ roomInfo, accessToken, onHome, onExitRoom }) {
    const [isLocationOpen, setIsLocationOpen] = useState(false);
    const [members, setMembers] = useState([]);
    const [places, setPlaces] = useState([]);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [selectedPlace, setSelectedPlace] = useState(null);
    const [selectedMemberName, setSelectedMemberName] = useState(null);

    const [meetingPoints, setMeetingPoints] = useState([]);
    const [calculationError, setCalculationError] = useState("");
    const [isCalculating, setIsCalculating] = useState(false);

    const [isSelectingLocation, setIsSelectingLocation] = useState(false);
    const [isLoadingDefaultOrigin, setIsLoadingDefaultOrigin] = useState(false);
    const [isLeavingRoom, setIsLeavingRoom] = useState(false);

    const [appointments, setAppointments] = useState([]);
    const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);

    const roomCode = roomInfo?.code || roomInfo?.roomCode || "";
    const roomTitle = roomInfo?.title || (roomCode ? `모임방 (${roomCode})` : "모임방");

    const loadRoomMembers = useCallback(async () => {
        if (!roomCode || !accessToken) {
            setMembers([]);
            return;
        }

        try {
            const response = await fetch(`${API_URL}/api/rooms/${roomCode}/members`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                },
            });

            if (!response.ok) {
                throw new Error(`참여자 목록 조회 실패 (${response.status})`);
            }

            const data = await response.json();
            const mapped = mapMembersFromApi(data);
            setMembers(mapped);

            const meMember = mapped.find((m) => m.me && m.hasOrigin);
            if (meMember) {
                const myLoc = {
                    lat: meMember.lat,
                    lng: meMember.lng,
                    address: meMember.address,
                };
                setCurrentLocation(myLoc);
                setSelectedPlace(myLoc);
            }
        } catch (error) {
            console.error("방 참여자 목록 조회 오류:", error);
        }
    }, [roomCode, accessToken]);

    const loadAppointments = useCallback(async () => {
        if (!roomCode || !accessToken) {
            setAppointments([]);
            return;
        }

        try {
            const response = await fetch(`${API_URL}/api/rooms/${roomCode}/appointments`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                },
            });

            if (!response.ok) return;

            const data = await response.json();
            setAppointments(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error("약속 목록 조회 오류:", error);
        }
    }, [roomCode, accessToken]);

    useEffect(() => {
        loadRoomMembers();
        loadAppointments();
    }, [loadRoomMembers, loadAppointments]);

    const saveMyDepartureToServer = async ({ lat, lng, address }) => {
        if (!roomCode || !accessToken) return;

        try {
            await fetch(`${API_URL}/api/rooms/${roomCode}/departures/me`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${accessToken}`,
                },
                body: JSON.stringify({
                    latitude: lat,
                    longitude: lng,
                    address,
                    placeName: address,
                }),
            });
        } catch (error) {
            console.error("출발지 서버 저장 실패:", error);
        }
    };

    const resetMeetingPoints = () => {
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

    const handleConfirmLocation = async (locationData) => {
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

        try {
            const check = await validateSeoulLocation({ lat, lng });
            if (!check.ok) {
                alert(check.message);
                return;
            }
        } catch (error) {
            console.error("서울 범위 검증 오류:", error);
            alert("위치 검증에 실패했습니다.");
            return;
        }

        const selectedMember = members.find(
            (member) => member.name === selectedMemberName
        );
        const resolvedAddress = locationData.address || "선택한 위치";

        setMembers((prevMembers) =>
            prevMembers.map((member) =>
                member.name === selectedMemberName
                    ? {
                        ...member,
                        address: resolvedAddress,
                        hasOrigin: true,
                        lat,
                        lng,
                    }
                    : member
            )
        );

        if (selectedMember?.me) {
            const updatedLocation = {
                ...locationData,
                address: resolvedAddress,
                lat,
                lng,
            };
            setCurrentLocation(updatedLocation);
            setSelectedPlace(updatedLocation);
            await saveMyDepartureToServer({ lat, lng, address: resolvedAddress });
        }

        resetMeetingPoints();
        handleCloseLocation();
    };

    const handleMapClick = async ({ lat, lng }) => {
        if (!isSelectingLocation || isCalculating) return;

        if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
            alert("올바른 위치가 아닙니다.");
            return;
        }

        const latitude = Number(lat);
        const longitude = Number(lng);

        try {
            const check = await validateSeoulLocation({
                lat: latitude,
                lng: longitude,
            });
            if (!check.ok) {
                alert(check.message);
                return;
            }
        } catch (error) {
            console.error("서울 범위 검증 오류:", error);
            alert("위치 검증에 실패했습니다.");
            return;
        }

        let address = "직접 선택한 위치";
        try {
            const result = await getAddressFromCoords(latitude, longitude);
            if (typeof result === "string" && result.trim()) {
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
            lat: latitude,
            lng: longitude,
            address,
        };

        setCurrentLocation(clickedLocation);
        setSelectedPlace(clickedLocation);

        setMembers((prevMembers) =>
            prevMembers.map((member) =>
                member.me
                    ? {
                        ...member,
                        address,
                        hasOrigin: true,
                        lat: latitude,
                        lng: longitude,
                    }
                    : member
            )
        );

        await saveMyDepartureToServer({
            lat: latitude,
            lng: longitude,
            address,
        });

        resetMeetingPoints();
        setIsSelectingLocation(false);
    };

    const handleUseDefaultOrigin = async () => {
        if (isLoadingDefaultOrigin || isCalculating) return;

        setIsLoadingDefaultOrigin(true);
        try {
            const result = await resolveDefaultAddressOrigin();
            if (!result.ok) {
                alert(result.message);
                return;
            }

            const { lat, lng, address } = result.origin;
            const defaultLocation = {
                lat: Number(lat),
                lng: Number(lng),
                address,
            };

            setCurrentLocation(defaultLocation);
            setSelectedPlace(defaultLocation);

            setMembers((prevMembers) =>
                prevMembers.map((member) =>
                    member.me
                        ? {
                            ...member,
                            ...defaultLocation,
                            hasOrigin: true,
                        }
                        : member
                )
            );

            await saveMyDepartureToServer(defaultLocation);

            resetMeetingPoints();
            setIsSelectingLocation(false);
            alert("기본 주소를 내 출발지로 설정했습니다.");
        } catch (error) {
            console.error("기본 주소 적용 실패:", error);
            alert("기본 주소를 불러오는 데 실패했습니다.");
        } finally {
            setIsLoadingDefaultOrigin(false);
        }
    };

    const handleCalculate = async () => {
        if (isCalculating) return;

        if (members.length < 2) {
            setCalculationError("중간 지점 계산을 위해 참여자가 2명 이상 필요합니다.");
            return;
        }

        const missingMembers = members.filter(
            (member) =>
                member.lat == null ||
                member.lng == null ||
                !Number.isFinite(Number(member.lat)) ||
                !Number.isFinite(Number(member.lng))
        );

        if (missingMembers.length > 0) {
            setCalculationError(
                `출발지를 설정하지 않은 참여자: ${missingMembers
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
                error.message || "대중교통 추천 장소 계산에 실패했습니다."
            );
        } finally {
            setIsCalculating(false);
        }
    };

    const handleExitRoomClick = async () => {
        if (isLeavingRoom) return;
        setIsLeavingRoom(true);

        try {
            if (roomCode && accessToken) {
                const response = await fetch(`${API_URL}/api/rooms/${roomCode}/leave`, {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                    },
                });
                if (!response.ok) {
                    throw new Error(`방 나가기 실패 (${response.status})`);
                }
            }
        } catch (error) {
            console.error("방 나가기 요청 오류:", error);
        } finally {
            setIsLeavingRoom(false);
            (onExitRoom || onHome)?.(roomCode);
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
                <button className="btn-home" type="button" onClick={onHome}>
                    홈 화면으로
                </button>

                <button
                    className="btn-exit"
                    type="button"
                    onClick={handleExitRoomClick}
                    disabled={isLeavingRoom}
                >
                    {isLeavingRoom ? "나가는 중..." : "방 나가기"}
                </button>
            </div>

            <div
                style={{
                    position: "absolute",
                    bottom: "30px",
                    right: "20px",
                    zIndex: 10,
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                    width: "250px",
                }}
            >
                <button
                    type="button"
                    onClick={() => setIsAppointmentModalOpen(true)}
                    style={{
                        width: "100%",
                        padding: "12px 18px",
                        backgroundColor: "#0f172a",
                        color: "#fff",
                        border: "none",
                        borderRadius: "10px",
                        fontWeight: "bold",
                        cursor: "pointer",
                        fontSize: "14px",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                    }}
                >
                    📅 약속 생성·확인 ({appointments.length})
                </button>

                <button
                    type="button"
                    disabled={isLoadingDefaultOrigin || isCalculating}
                    onClick={handleUseDefaultOrigin}
                    style={{
                        width: "100%",
                        padding: "12px 18px",
                        backgroundColor: "#16a34a",
                        color: "#fff",
                        border: "none",
                        borderRadius: "10px",
                        fontWeight: "bold",
                        cursor: "pointer",
                        fontSize: "14px",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                    }}
                >
                    {isLoadingDefaultOrigin
                        ? "기본 주소 불러오는 중..."
                        : "🏠 기본 주소로 출발지 설정"}
                </button>

                <button
                    type="button"
                    disabled={isCalculating}
                    onClick={() => setIsSelectingLocation((prev) => !prev)}
                    style={{
                        width: "100%",
                        padding: "12px 18px",
                        backgroundColor: isSelectingLocation ? "#ff4d4f" : "#4f46e5",
                        color: "#fff",
                        border: "none",
                        borderRadius: "10px",
                        fontWeight: "bold",
                        cursor: isCalculating ? "not-allowed" : "pointer",
                        fontSize: "14px",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                    }}
                >
                    {isSelectingLocation
                        ? "📍 위치 지정 모드 ON (지도 클릭)"
                        : "🗺️ 지도로 위치 지정하기"}
                </button>
            </div>

            <RoomCard
                title={roomTitle}
                code={roomCode}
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

            <AppointmentModal
                isOpen={isAppointmentModalOpen}
                onClose={() => setIsAppointmentModalOpen(false)}
                roomCode={roomCode}
                roomTitle={roomTitle}
                accessToken={accessToken}
                meetingPoints={meetingPoints}
                selectedPlace={selectedPlace}
                appointments={appointments}
                onAppointmentCreated={(created) => {
                    setAppointments((prev) => [...prev, created]);
                }}
            />
        </main>
    );
}