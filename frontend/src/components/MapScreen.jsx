import { useEffect, useState } from "react";

import MapView from "./MapView";
import RoomCard from "./RoomCard";
import LocationModal from "./LocationModal";

import AppointmentDateTimePicker from "./AppointmentDateTimePicker";
import { getAddressFromCoords } from "../services/kakaoMapService";
import { findBalancedMeetingPoints } from "../services/transitMeetingService";
import { validateSeoulLocation } from "../utils/seoulRange";
import { resolveDefaultAddressOrigin } from "../services/originService";
import "./MapScreen.css";
import {
    getAppointment,
    createAppointment,
    updateAppointment,
} from "../services/appointmentService";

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

export default function MapScreen({ roomInfo, accessToken, onGoHome, onLeaveRoom }) {
    const roomId = roomInfo?.roomId;

    const [appointment, setAppointment] = useState(null);
    // 남은 시간을 계산하기 위한 현재 시각
    const [now, setNow] = useState(() => Date.now());
    const [isAppointmentOpen, setIsAppointmentOpen] = useState(false);
    const [appointmentError, setAppointmentError] = useState("");
    const [isSavingAppointment, setIsSavingAppointment] = useState(false);
    const [isLeavingRoom, setIsLeavingRoom] = useState(false);

    // 1. 기존 약속 조회
    useEffect(() => {
        if (!roomId || !accessToken) return;

        let cancelled = false;

        async function loadAppointment() {
            try {
                const data = await getAppointment(roomId, accessToken);

                if (!cancelled) {
                    setAppointment(
                        data?.hasAppointment && data.status === "SCHEDULED"
                            ? data
                            : null
                    );
                }
            } catch (error) {
                if (!cancelled) {
                    setAppointmentError(error.message);
                }
            }
        }

        loadAppointment();

        return () => {
            cancelled = true;
        };
    }, [roomId, accessToken]);

    // 2. 1초마다 현재 시간 갱신
    useEffect(() => {
        if (!appointment?.appointmentAt) return;

        const timer = setInterval(() => {
            setNow(Date.now());
        }, 1000);

        return () => clearInterval(timer);
    }, [appointment?.appointmentAt]);

    // 3. 약속 시간을 밀리초로 변환
    const appointmentTime = appointment?.appointmentAt
        ? new Date(appointment.appointmentAt).getTime()
        : null;

    // 4. 유효한 약속인지 확인
    const hasValidAppointment =
        appointment?.status === "SCHEDULED" &&
        appointmentTime !== null &&
        Number.isFinite(appointmentTime);

    // 5. 남은 시간 계산
    const remainingSeconds = hasValidAppointment
        ? Math.max(0, Math.ceil((appointmentTime - now) / 1000))
        : 0;

    const remainingDays = Math.floor(remainingSeconds / 86400);
    const remainingHours = Math.floor((remainingSeconds % 86400) / 3600);
    const remainingMinutes = Math.floor((remainingSeconds % 3600) / 60);
    const remainingSecs = remainingSeconds % 60;

    // 6. 한국 시간 기준 날짜 표시
    const formattedAppointment = hasValidAppointment
        ? new Intl.DateTimeFormat("ko-KR", {
            timeZone: "Asia/Seoul",
            year: "numeric",
            month: "long",
            day: "numeric",
            weekday: "short",
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
        }).format(new Date(appointmentTime))
        : "";

    const handleSaveAppointment = async (appointmentAt) => {
        if (!roomId || !accessToken || isSavingAppointment) return;

        setIsSavingAppointment(true);
        setAppointmentError("");

        try {
            const result = appointment
                ? await updateAppointment(roomId, accessToken, appointmentAt)
                : await createAppointment(roomId, accessToken, appointmentAt);

            setAppointment({
                hasAppointment: true,
                appointmentAt: result.appointmentAt,
                status: result.status,
            });

            setIsAppointmentOpen(false);
            alert("약속 일시가 저장되었습니다.");
        } catch (error) {
            setAppointmentError(error.message);
        } finally {
            setIsSavingAppointment(false);
        }
    };

    const handleLeaveRoom = async () => {
        if (!roomId || !accessToken || isLeavingRoom) return;

        const confirmed = window.confirm(
            "정말 이 방에서 나가시겠습니까?\n" +
            "방장이라면 다른 참가자에게 방장 권한이 이전됩니다."
        );

        if (!confirmed) return;

        setIsLeavingRoom(true);

        try {
            const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

            const response = await fetch(
                `${API_URL}/api/rooms/${roomId}/members/me`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                    },
                }
            );

            if (!response.ok) {
                if (response.status === 409) {
                    throw new Error(
                        "혼자 남은 방장은 아직 방을 나갈 수 없습니다."
                    );
                }

                if (response.status === 401 || response.status === 403) {
                    throw new Error("방 나가기 권한을 확인할 수 없습니다.");
                }

                throw new Error(`방 나가기에 실패했습니다. (${response.status})`);
            }

            const result = await response.json();

            if (result.left !== true) {
                throw new Error("방 나가기 결과를 확인할 수 없습니다.");
            }

            // 서버에서 정상적으로 퇴장한 경우에만 홈으로 이동
            onLeaveRoom?.();
        } catch (error) {
            alert(error.message || "방 나가기 중 오류가 발생했습니다.");
        } finally {
            setIsLeavingRoom(false);
        }
    };
    // 위치 설정 모달
    const [isLocationOpen, setIsLocationOpen] = useState(false);

    // 참가자 목록
    const [members, setMembers] = useState(initialMembers);

    // 지도 관련 상태
    const [places, setPlaces] = useState([]);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [selectedPlace, setSelectedPlace] = useState(null);
    // 공평성 알고리즘 추천 결과에서 선택한 약속 장소
    const [selectedMeetingPoint, setSelectedMeetingPoint] = useState(null);
    // 수정할 참가자
    const [selectedMemberName, setSelectedMemberName] = useState(null);

    // 대중교통 추천 관련 상태
    const [meetingPoints, setMeetingPoints] = useState([]);
    const [calculationError, setCalculationError] = useState("");
    const [isCalculating, setIsCalculating] = useState(false);

    // 지환이의 지도 직접 위치 지정 기능 복구
    const [isSelectingLocation, setIsSelectingLocation] = useState(false);
    const [isLoadingDefaultOrigin, setIsLoadingDefaultOrigin] = useState(false);

    // 출발지가 변경되면 이전 추천 결과 초기화
    const resetMeetingPoints = () => {
        setMeetingPoints([]);
        setCalculationError("");
        setSelectedMeetingPoint(null);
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
            // 서울 범위 검증
            // 모달의 표시용 주소가 부정확할 수 있으므로 좌표로 확인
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

        // 선택한 참가자의 출발지 업데이트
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

        // 내 출발지인 경우 지도에도 반영
        if (selectedMember?.me) {
            const updatedLocation = {
                ...locationData,
                lat,
                lng,
            };

            setCurrentLocation(updatedLocation);
            setSelectedPlace(updatedLocation);
        }

        // 기존 추천 결과 초기화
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
            alert("올바른 위치가 아닙니다.");
            return;
        }

        const latitude = Number(lat);
        const longitude = Number(lng);

        // 서울 범위 검증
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
                        lat: latitude,
                        lng: longitude,
                    }
                    : member
            )
        );

        resetMeetingPoints();
        setIsSelectingLocation(false);
    };
    // 마이페이지에 등록된 기본 주소를 내 출발지로 설정
    const handleUseDefaultOrigin = async () => {
        // 중복 실행 방지
        if (isLoadingDefaultOrigin || isCalculating) return;

        setIsLoadingDefaultOrigin(true);

        try {
            // 1. 마이페이지의 기본 주소 조회
            const result = await resolveDefaultAddressOrigin();

            // 2. 기본 주소가 없거나 검증에 실패한 경우
            if (!result.ok) {
                alert(result.message);
                return;
            }

            // 3. 주소와 좌표 가져오기
            const { lat, lng, address } = result.origin;

            const defaultLocation = {
                lat: Number(lat),
                lng: Number(lng),
                address,
            };

            // 4. 메인 지도 위치 변경
            setCurrentLocation(defaultLocation);
            setSelectedPlace(defaultLocation);

            // 5. 내 출발지 정보 변경
            setMembers((prevMembers) =>
                prevMembers.map((member) =>
                    member.me
                        ? {
                            ...member,
                            ...defaultLocation,
                        }
                        : member
                )
            );

            // 6. 이전 중간 지점 추천 결과 초기화
            resetMeetingPoints();

            // 7. 지도 직접 지정 모드 해제
            setIsSelectingLocation(false);

            alert("기본 주소를 내 출발지로 설정했습니다.");
        } catch (error) {
            console.error("기본 주소 적용 실패:", error);
            alert("기본 주소를 불러오는 데 실패했습니다.");
        } finally {
            setIsLoadingDefaultOrigin(false);
        }
    };
    // 추천 결과 중 하나를 약속 장소로 선택
    const handleSelectMeetingPoint = (point) => {
        setSelectedMeetingPoint(point);

        // 기존 지도 이동 기능 유지
        setSelectedPlace(point);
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
        setSelectedMeetingPoint(null);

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
                <button
                    className="btn-home"
                    type="button"
                    onClick={onGoHome}
                    disabled={isLeavingRoom}
                >
                    홈 화면으로
                </button>

                <button
                    className="btn-exit"
                    type="button"
                    onClick={handleLeaveRoom}
                    disabled={isLeavingRoom}
                >
                    {isLeavingRoom ? "나가는 중..." : "방 나가기"}
                </button>
            </div>
            {/* 마이페이지 기본 주소를 출발지로 적용하는 버튼 */}
            {/* 우측 하단 위치 설정 버튼 */}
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
                {/* 기본 주소 설정 */}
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

                {/* 지도 직접 위치 지정 */}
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


            {/* 약속 일시 설정 드롭다운 */}
            {roomId && accessToken && (
                <section className="appointment-panel">
                    <div className="appointment-panel-header">
                        <div className="appointment-panel-title">
                            <span className="appointment-panel-icon">📅</span>
                            <strong>
                                {appointment ? "약속 일시 변경" : "약속 일시 설정"}
                            </strong>
                        </div>

                        <button
                            type="button"
                            className="appointment-panel-toggle"
                            onClick={() => setIsAppointmentOpen((prev) => !prev)}
                            aria-expanded={isAppointmentOpen}
                            aria-label={
                                isAppointmentOpen
                                    ? "약속 설정 하기"
                                    : "약속 설정창 닫기"
                            }
                        >
                <span
                    className={
                        isAppointmentOpen
                            ? "appointment-chevron open"
                            : "appointment-chevron"
                    }
                >
                    ▼
                </span>
                        </button>
                    </div>

                    {/* 공평성 알고리즘으로 선택한 약속 장소 */}
                    <div className="appointment-selected-place">
    <span className="appointment-place-label">
        📍 선택한 약속 장소
    </span>

                        {selectedMeetingPoint ? (
                            <>
                                <strong className="appointment-place-name">
                                    {selectedMeetingPoint.stationName}
                                </strong>

                                <span className="appointment-place-info">
                평균 이동 시간 {selectedMeetingPoint.averageMinutes}분
                                    {" · "}
                                    이동 시간 편차 {selectedMeetingPoint.timeSpreadMinutes}분
            </span>
                            </>
                        ) : (
                            <span className="appointment-place-empty">
            왼쪽 추천 결과에서 장소를 선택해 주세요.
        </span>
                        )}
                    </div>

                    {/* 저장된 약속 날짜 및 카운트다운 */}
                    {hasValidAppointment && (
                        <div className="appointment-countdown">
                            <div className="appointment-countdown-heading">
                                <span>🕒</span>
                                <strong>다가오는 약속</strong>
                            </div>

                            <div className="appointment-countdown-date">
                                {formattedAppointment}
                            </div>

                            {remainingSeconds > 0 ? (
                                <>
                                    <p className="appointment-countdown-label">
                                        약속까지 남은 시간
                                    </p>

                                    <div className="appointment-countdown-grid">
                                        <div className="appointment-time-box">
                                            <strong>{remainingDays}</strong>
                                            <span>일</span>
                                        </div>

                                        <div className="appointment-time-box">
                                            <strong>{String(remainingHours).padStart(2, "0")}</strong>
                                            <span>시간</span>
                                        </div>

                                        <div className="appointment-time-box">
                                            <strong>{String(remainingMinutes).padStart(2, "0")}</strong>
                                            <span>분</span>
                                        </div>

                                        <div className="appointment-time-box">
                                            <strong>{String(remainingSecs).padStart(2, "0")}</strong>
                                            <span>초</span>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <p className="appointment-countdown-finished">
                                    약속 시간이 되었습니다!
                                </p>
                            )}
                        </div>
                    )}

                    {isAppointmentOpen && (
                        <div className="appointment-panel-content">
                            <p className="appointment-panel-guide">
                                약속할 날짜와 시간을 선택해 주세요.
                            </p>

                            <AppointmentDateTimePicker
                                onConfirm={handleSaveAppointment}
                            />

                            {isSavingAppointment && (
                                <p className="appointment-panel-loading">
                                    약속 일시 저장 중...
                                </p>
                            )}

                            {appointmentError && (
                                <p className="appointment-panel-error" role="alert">
                                    {appointmentError}
                                </p>
                            )}
                        </div>
                    )}
                </section>
            )}


            <RoomCard
                title={roomInfo?.title || "모임방"}
                code={roomInfo?.code || "------"}
                members={members}
                meetingPoints={meetingPoints}
                calculationError={calculationError}
                isCalculating={isCalculating}
                onChangeLocation={handleChangeLocation}
                onCalculate={handleCalculate}
                onSelectMeetingPoint={handleSelectMeetingPoint}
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
