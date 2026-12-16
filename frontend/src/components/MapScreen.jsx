import { useEffect, useState, useRef } from "react";
import { fetchProfileImageBlob } from "../services/profileImageService";
import MapView from "./MapView";
import RoomCard from "./RoomCard";
import LocationModal from "./LocationModal";
import PlaceRecommendationPanel from "./PlaceRecommendationPanel";
import PlaceDetailCard from "./PlaceDetailCard";

import AppointmentDateTimePicker from "./AppointmentDateTimePicker";
import {
    getAddressFromCoords,
    searchNearbyPlaces,
} from "../services/kakaoMapService";
import { findBalancedMeetingPoints } from "../services/transitMeetingService";
import { validateSeoulLocation } from "../utils/seoulRange";
import { resolveDefaultAddressOrigin } from "../services/originService";
import useRoomSocket from "../hooks/useRoomSocket";
import {
    PLACE_SEARCH_RADIUS,
    PLACE_SEARCH_SIZE,
} from "../services/placeCategories";
import "./MapScreen.css";
import {
    getAppointment,
    createAppointment,
    updateAppointment,
} from "../services/appointmentService";

// 참여자별 지도 마커 색상
const MEMBER_COLORS = [
    "#f4a6a6", "#f6c9a0", "#f7e27a", "#b5e08a",
    "#7fdce3", "#c4b5fd", "#f9a8d4",
];

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export default function MapScreen({ roomInfo, accessToken, onGoHome, onLeaveRoom }) {
    const roomId = roomInfo?.roomId;
    const roomCode = roomInfo?.code;

    const [appointment, setAppointment] = useState(null);
    // 남은 시간을 계산하기 위한 현재 시각
    const [now, setNow] = useState(() => Date.now());
    const [isAppointmentOpen, setIsAppointmentOpen] = useState(false);
    const [appointmentError, setAppointmentError] = useState("");
    const [isSavingAppointment, setIsSavingAppointment] = useState(false);
    const [isAppointmentLoaded, setIsAppointmentLoaded] = useState(false);
    const [isLeavingRoom, setIsLeavingRoom] = useState(false);

    // 1. 기존 약속 조회
    useEffect(() => {
        if (!roomCode || !accessToken) return;

        let cancelled = false;

        async function loadAppointment() {
            try {
                const data = await getAppointment(roomCode, accessToken);
                if (!cancelled) {
                    setAppointment(
                        data?.hasAppointment && data.status === "SCHEDULED"
                            ? data
                            : null
                    );
                    setAppointmentError("");
                    setIsAppointmentLoaded(true);
                }
            } catch (error) {
                if (!cancelled) {
                    setAppointmentError(error.message);
                    setIsAppointmentLoaded(false);
                }
            }
        }

        setIsAppointmentLoaded(false);
        loadAppointment();
        // 방장이 저장한 장소와 시간을 다른 참여자 화면에도 반영
        const timer = setInterval(loadAppointment, 15000);

        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [roomCode, accessToken]);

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

    // 최종 약속 장소는 DB에 저장한다. 이전 약속을 시간만 수정하는 경우
    // 이미 저장된 장소를 잃어버리지 않도록 기존 값을 유지한다.
    const getAppointmentPlace = () => {
        if (selectedRecommendedPlace) {
            const station = selectedMeetingPoint?.stationName;
            const cafeName = selectedRecommendedPlace.placeName;
            return {
                placeName: station ? `${station} · ${cafeName}` : cafeName,
                address: selectedRecommendedPlace.roadAddress || selectedRecommendedPlace.address || null,
                latitude: Number(selectedRecommendedPlace.lat),
                longitude: Number(selectedRecommendedPlace.lng),
            };
        }
        if (selectedMeetingPoint) {
            return {
                placeName: selectedMeetingPoint.stationName,
                address: selectedMeetingPoint.address || null,
                latitude: Number(selectedMeetingPoint.lat ?? selectedMeetingPoint.latitude),
                longitude: Number(selectedMeetingPoint.lng ?? selectedMeetingPoint.longitude),
            };
        }
        return {
            placeName: appointment?.placeName || null,
            address: appointment?.address || null,
            latitude: appointment?.latitude ?? null,
            longitude: appointment?.longitude ?? null,
        };
    };

    const handleSaveAppointment = async (appointmentAt) => {
        if (!roomCode || !accessToken || isSavingAppointment || !isAppointmentLoaded) return;

        setIsSavingAppointment(true);
        setAppointmentError("");

        try {
            const place = getAppointmentPlace();
            const result = appointment
                ? await updateAppointment(roomCode, accessToken, appointmentAt, place)
                : await createAppointment(roomCode, accessToken, appointmentAt, place);

            setAppointment(result);
            setIsAppointmentOpen(false);
            alert("약속 일시와 장소가 저장되었습니다.");
        } catch (error) {
            setAppointmentError(error.message);
        } finally {
            setIsSavingAppointment(false);
        }
    };

    // 이미 일시를 설정한 후 카페를 고른 경우, 시간은 유지하고 장소만 저장
    const handleSaveAppointmentPlace = async () => {
        if (!appointment?.appointmentAt || !selectedRecommendedPlace ||
                !isAppointmentLoaded || isSavingAppointment) return;

        setIsSavingAppointment(true);
        setAppointmentError("");
        try {
            const result = await updateAppointment(
                roomCode, accessToken, appointment.appointmentAt, getAppointmentPlace()
            );
            setAppointment(result);
            alert("선택한 약속 장소가 참여자에게 공유되었습니다.");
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
            const API_URL = (import.meta.env.VITE_API_URL || "").replace(
                /\/$/,
                ""
            );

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

                throw new Error(
                    `방 나가기에 실패했습니다. (${response.status})`
                );
            }

            const result = await response.json();

            if (result.left !== true) {
                throw new Error("방 나가기 결과를 확인할 수 없습니다.");
            }

            // 서버에서 정상적으로 퇴장한 경우에만 홈으로 이동
            realtime.leave();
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
    const [members, setMembers] = useState([]);
    const [membersLoading, setMembersLoading] = useState(true);
    const [membersError, setMembersError] = useState("");
    const [isSavingDeparture, setIsSavingDeparture] = useState(false);
    const [profileImageUrls, setProfileImageUrls] = useState({});
    const reloadMembersRef = useRef(null);

    // 실제 모임방 참여자와 출발지를 DB에서 조회
    useEffect(() => {
        if (!roomId || !accessToken) {
            setMembers([]);
            setMembersLoading(false);
            return;
        }

        let cancelled = false;

        const loadMembers = async () => {
            try {
                const response = await fetch(`${API_URL}/api/rooms/${roomId}/members`, {
                    headers: { Authorization: `Bearer ${accessToken}` },
                });
                if (!response.ok) {
                    throw new Error(`참여자 조회에 실패했습니다. (${response.status})`);
                }
                const data = await response.json();
                if (!Array.isArray(data)) {
                    throw new Error("참여자 데이터 형식이 올바르지 않습니다.");
                }
                if (cancelled) return;

                setMembers(data.map((member, index) => ({
                    userId: member.userId,

                    // 실제 회원 프로필
                    name: member.name,
                    nickname: member.nickname,
                    profileImagePath: member.profileImagePath,

                    // 본인 및 방장 여부
                    me: member.me,
                    host: member.host,

                    // 지도 마커 정보
                    color: MEMBER_COLORS[index % MEMBER_COLORS.length],
                    address: member.address || "출발지 미설정",
                    lat: member.lat ?? null,
                    lng: member.lng ?? null,
                })));
                setMembersError("");
            } catch (error) {
                if (!cancelled) {
                    console.error("참여자 목록 조회 오류:", error);
                    setMembersError(error.message);
                }
            } finally {
                if (!cancelled) setMembersLoading(false);
            }
        };

        setMembers([]);
        setMembersLoading(true);
        reloadMembersRef.current = loadMembers;
        loadMembers();

        // 다른 참가자의 입장·퇴장·출발지 설정 변경도 반영
        const timer = setInterval(loadMembers, 15000);
        return () => {
            cancelled = true;
            reloadMembersRef.current = null;
            clearInterval(timer);
        };
    }, [roomId, accessToken]);

    // 다른 참여자가 들어오거나 나가면 바로 목록 갱신 (FR-010)
    const realtime = useRoomSocket({
        roomId,
        accessToken,
        onMembersChanged: () => reloadMembersRef.current?.(),
    });

    // 참여자의 사진 경로가 변경되었을 때만 다시 조회
    const profileImagePathsKey = members
        .map((member) =>
            `${member.userId}:${member.profileImagePath || ""}`
        )
        .join("|");

    useEffect(() => {
        let cancelled = false;
        const createdUrls = [];

        const imageMembers = members.filter(
            (member) =>
                member.userId &&
                member.profileImagePath
        );

        // 사진이 없는 회원은 기본 아바타 사용
        if (!accessToken || imageMembers.length === 0) {
            setProfileImageUrls({});
            return;
        }

        async function loadProfileImages() {
            const results = await Promise.all(
                imageMembers.map(async (member) => {
                    try {
                        const blob = await fetchProfileImageBlob(
                            member.profileImagePath,
                            accessToken
                        );

                        if (!blob) return null;

                        const imageUrl = URL.createObjectURL(blob);
                        createdUrls.push(imageUrl);

                        return [member.userId, imageUrl];
                    } catch (error) {
                        console.error(
                            "참여자 프로필 사진 조회 실패:",
                            member.userId,
                            error
                        );
                        return null;
                    }
                })
            );

            if (cancelled) return;

            setProfileImageUrls(
                Object.fromEntries(results.filter(Boolean))
            );
        }

        loadProfileImages();

        return () => {
            cancelled = true;

            // 이전 사진 URL 메모리 정리
            createdUrls.forEach((url) => URL.revokeObjectURL(url));
        };
    }, [profileImagePathsKey, accessToken]);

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

    // 주변 장소 추천 관련 상태
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [recommendedPlaces, setRecommendedPlaces] = useState([]);
    const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
    const [placeSearchError, setPlaceSearchError] = useState("");
    const [selectedRecommendedPlace, setSelectedRecommendedPlace] =
        useState(null);

    // 카테고리를 빠르게 바꿀 때 이전 검색 결과가 덮어쓰지 않도록 요청 번호 관리
    const placeSearchRequestRef = useRef(0);

    // 주변 장소 검색 상태 초기화(임시, 나중에 수정해주세요)
    const clearPlaceSearch = () => {
        // 진행 중인 검색 결과가 나중에 덮어쓰지 않도록 요청 번호 증가
        placeSearchRequestRef.current += 1;

        setSelectedCategory(null);
        setRecommendedPlaces([]);
        setSelectedRecommendedPlace(null);
        setPlaceSearchError("");
        setIsSearchingPlaces(false);
    };

    // 지환이의 지도 직접 위치 지정 기능 복구
    const [isSelectingLocation, setIsSelectingLocation] = useState(false);
    const [isLoadingDefaultOrigin, setIsLoadingDefaultOrigin] = useState(false);

    // 출발지가 바뀌면 이전 추천 결과 초기화
    const resetMeetingPoints = () => {
        setMeetingPoints([]);
        setCalculationError("");
        setSelectedMeetingPoint(null);

        clearPlaceSearch();
    };

    // 서버에 저장한 뒤에만 프론트 상태 갱신 (로그인 사용자만 수정)
    const saveMyDeparture = async (locationData) => {
        if (!roomCode || !accessToken) {
            throw new Error("방 정보 또는 로그인 정보가 없습니다.");
        }
        if (isSavingDeparture) {
            throw new Error("출발지 저장이 진행 중입니다.");
        }

        const lat = Number(locationData?.lat);
        const lng = Number(locationData?.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            throw new Error("올바른 출발지 좌표가 아닙니다.");
        }

        setIsSavingDeparture(true);
        try {
            const response = await fetch(
                `${API_URL}/api/rooms/${encodeURIComponent(roomCode)}/departures/me`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        latitude: lat,
                        longitude: lng,
                        address: locationData.address || null,
                        placeName: locationData.placeName || null,
                    }),
                }
            );

            if (!response.ok) {
                throw new Error(`출발지 저장에 실패했습니다. (${response.status})`);
            }

            const savedLocation = {
                lat,
                lng,
                address: locationData.address || "선택한 위치",
            };
            setMembers((prev) => prev.map((member) =>
                member.me ? { ...member, ...savedLocation } : member
            ));
            setCurrentLocation(savedLocation);
            setSelectedPlace(savedLocation);
            resetMeetingPoints();
            realtime.notifyChanged();
            return savedLocation;
        } finally {
            setIsSavingDeparture(false);
        }
    };

    // 참가자 출발지 변경 (본인만 가능)
    const handleChangeLocation = (memberName) => {
        const member = members.find((item) => item.name === memberName);
        if (!member?.me) {
            alert("본인의 출발지만 수정할 수 있습니다.");
            return;
        }
        setSelectedMemberName(memberName);
        setIsLocationOpen(true);
    };

    const handleCloseLocation = () => {
        if (isSavingDeparture) return;
        setIsLocationOpen(false);
        setSelectedMemberName(null);
    };

    // 위치 선택 모달에서 내 출발지 저장
    const handleConfirmLocation = async (locationData) => {
        if (
            !locationData || locationData.lat == null || locationData.lng == null ||
            !Number.isFinite(Number(locationData.lat)) ||
            !Number.isFinite(Number(locationData.lng)) ||
            !selectedMemberName
        ) {
            alert("위치를 먼저 선택해주세요.");
            return;
        }

        const selectedMember = members.find(
            (member) => member.name === selectedMemberName
        );
        if (!selectedMember?.me) {
            alert("본인의 출발지만 수정할 수 있습니다.");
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
            await saveMyDeparture({
                lat,
                lng,
                address: locationData.address || "선택한 위치",
                placeName: locationData.placeName || null,
            });
            setIsLocationOpen(false);
            setSelectedMemberName(null);
            alert("출발지가 DB에 저장되었습니다.");
        } catch (error) {
            console.error("출발지 저장 오류:", error);
            alert(error.message || "출발지 저장에 실패했습니다.");
        }
    };

    // 지환이 기능: 지도 클릭으로 직접 출발지 지정
    const handleMapClick = async ({ lat, lng }) => {
        if (!isSelectingLocation || isCalculating) return;

        if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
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

        try {
            await saveMyDeparture({
                lat: latitude,
                lng: longitude,
                address,
            });
            setIsSelectingLocation(false);
            alert("출발지가 DB에 저장되었습니다.");
        } catch (error) {
            console.error("지도 출발지 저장 오류:", error);
            alert(error.message || "출발지 저장에 실패했습니다.");
        }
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

            // 저장 성공 후 화면 및 중간 지점 추천 초기화
            const check = await validateSeoulLocation({
                lat: defaultLocation.lat,
                lng: defaultLocation.lng,
            });
            if (!check.ok) {
                alert(check.message);
                return;
            }
            await saveMyDeparture(defaultLocation);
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
        setSelectedPlace(point);

        // 중간 지점이 바뀌면 이전 주변 장소 검색 결과 초기화
        clearPlaceSearch();
    };

    // 선택한 공평한 중간 지점 주변 장소 검색
    const handleSearchNearbyPlaces = async (category) => {
        if (!selectedMeetingPoint) {
            alert("먼저 공평한 중간 지점을 선택해 주세요.");
            return;
        }

        const lat = Number(
            selectedMeetingPoint.lat ?? selectedMeetingPoint.latitude
        );

        const lng = Number(
            selectedMeetingPoint.lng ?? selectedMeetingPoint.longitude
        );

        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            setPlaceSearchError(
                "선택한 중간 지점의 좌표를 확인할 수 없습니다."
            );
            return;
        }

        const requestId = placeSearchRequestRef.current + 1;
        placeSearchRequestRef.current = requestId;

        setSelectedCategory(category);
        setRecommendedPlaces([]);
        setSelectedRecommendedPlace(null);
        setPlaceSearchError("");
        setIsSearchingPlaces(true);

        try {
            const results = await searchNearbyPlaces(
                category,
                lat,
                lng,
                PLACE_SEARCH_RADIUS,
                PLACE_SEARCH_SIZE
            );

            // 더 최신 검색이 시작됐다면 이 결과는 버림
            if (requestId !== placeSearchRequestRef.current) return;

            setRecommendedPlaces(results);

            if (results.length === 0) {
                setPlaceSearchError(
                    "주변에 검색 결과가 없습니다. 다른 카테고리를 선택해 주세요."
                );
            }
        } catch (error) {
            if (requestId !== placeSearchRequestRef.current) return;

            console.error("주변 장소 검색 실패:", error);

            setPlaceSearchError(
                error.message || "주변 장소 검색에 실패했습니다."
            );
        } finally {
            if (requestId === placeSearchRequestRef.current) {
                setIsSearchingPlaces(false);
            }
        }
    };

    // 추천 장소 목록(또는 지도 라벨)에서 장소 선택
    const handleSelectRecommendedPlace = (place) => {
        setSelectedRecommendedPlace(place);
        setSelectedPlace(place);
    };

    // 하단 카드: 지도에서 보기 (선택한 장소로 다시 이동)
    const handleShowPlaceOnMap = () => {
        if (!selectedRecommendedPlace) return;

        // 같은 장소여도 effect가 다시 실행되도록 새 객체로 전달
        setSelectedPlace({ ...selectedRecommendedPlace });
    };

    // 하단 카드: 카카오맵 길찾기
    const handleDirections = () => {
        if (!selectedRecommendedPlace) return;

        const { placeName, lat, lng } = selectedRecommendedPlace;

        window.open(
            `https://map.kakao.com/link/to/${encodeURIComponent(
                placeName
            )},${lat},${lng}`,
            "_blank",
            "noopener,noreferrer"
        );
    };

    // 대중교통 기반 공평한 중간 지점 계산
    const handleCalculate = async () => {
        if (isCalculating) return;
        if (membersLoading || membersError || members.length === 0) {
            setCalculationError("참여자 목록을 불러온 후 다시 시도해 주세요.");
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

        // 기존 주변 장소 추천 결과 초기화
        clearPlaceSearch();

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

    // 저장된 약속 장소가 있으면 일반 참여자의 지도만 해당 위치로 이동.
    // 날짜만 정해지고 장소는 없는 경우에는 기존 지도 위치를 유지한다.
    const confirmedAppointmentPlace =
        !membersLoading &&
        members.some((member) => member.me && !member.host) &&
        appointment?.status === "SCHEDULED" &&
        appointment?.latitude != null &&
        appointment?.longitude != null
            ? {
                latitude: appointment.latitude,
                longitude: appointment.longitude,
                placeName: appointment.placeName,
            }
            : null;

    return (
        <main className="map-screen">
            <MapView
                confirmedAppointmentPlace={confirmedAppointmentPlace}
                places={places}
                currentLocation={currentLocation}
                selectedPlace={selectedPlace}
                members={members}
                recommendations={meetingPoints}
                selectedMeetingPoint={selectedMeetingPoint}
                recommendedPlaces={recommendedPlaces}
                selectedRecommendedPlace={selectedRecommendedPlace}
                categoryIcon={selectedCategory?.icon}
                onSelectRecommendedPlace={handleSelectRecommendedPlace}
                onMapClick={handleMapClick}
            />

            <div className="top-buttons">
                <button
                    className="btn-home"
                    type="button"
                    onClick={() => {
                        realtime.away();
                        onGoHome?.();
                    }}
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
                        backgroundColor: isSelectingLocation
                            ? "#ff4d4f"
                            : "#4f46e5",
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
                <section className={isAppointmentOpen ? "appointment-panel appointment-panel--expanded" : "appointment-panel"}>
                    <div className="appointment-panel-header">
                        <div className="appointment-panel-title">
                            <span className="appointment-panel-icon">📅</span>
                            <strong>
                                {appointment
                                    ? "약속 일시 변경"
                                    : "약속 일시 설정"}
                            </strong>
                        </div>

                        <button
                            type="button"
                            className="appointment-panel-toggle"
                            onClick={() =>
                                setIsAppointmentOpen((prev) => !prev)
                            }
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

                        {appointment?.placeName ? (
                            <>
                                <strong className="appointment-place-name">
                                    {appointment.placeName}
                                </strong>
                                {appointment.address && (
                                    <span className="appointment-place-info">
                                        {appointment.address}
                                    </span>
                                )}
                            </>
                        ) : selectedMeetingPoint ? (
                            <>
                                <strong className="appointment-place-name">
                                    {selectedMeetingPoint.stationName}
                                    {selectedRecommendedPlace ? ` · ${selectedRecommendedPlace.placeName}` : ""}
                                </strong>
                                <span className="appointment-place-info">
                                    {selectedRecommendedPlace
                                        ? "아직 저장되지 않은 장소입니다."
                                        : `평균 이동 시간 ${selectedMeetingPoint.averageMinutes}분 · 이동 시간 편차 ${selectedMeetingPoint.timeSpreadMinutes}분`}
                                </span>
                            </>
                        ) : (
                            <span className="appointment-place-empty">
                                왼쪽 추천 결과에서 장소를 선택해 주세요.
                            </span>
                        )}
                        {appointment?.appointmentAt && selectedRecommendedPlace &&
                            members.some((member) => member.me && member.host) && (
                                <button
                                    type="button"
                                    className="appointment-edit-button"
                                    onClick={handleSaveAppointmentPlace}
                                    disabled={isSavingAppointment || !isAppointmentLoaded}
                                    style={{ marginTop: "10px" }}
                                >
                                    📍 선택한 장소를 약속 장소로 저장
                                </button>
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

                            <button
                                type="button"
                                className="appointment-edit-button"
                                onClick={() => {
                                    setAppointmentError("");
                                    setIsAppointmentOpen(true);
                                }}
                                disabled={isSavingAppointment}
                                style={{
                                    marginTop: "12px",
                                    padding: "9px 14px",
                                    border: "1px solid #93c5fd",
                                    borderRadius: "8px",
                                    color: "#2563eb",
                                    backgroundColor: "#fff",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                }}
                            >
                                ✏️ 약속 수정
                            </button>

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
                                            <strong>
                                                {String(remainingHours).padStart(
                                                    2,
                                                    "0"
                                                )}
                                            </strong>
                                            <span>시간</span>
                                        </div>

                                        <div className="appointment-time-box">
                                            <strong>
                                                {String(
                                                    remainingMinutes
                                                ).padStart(2, "0")}
                                            </strong>
                                            <span>분</span>
                                        </div>

                                        <div className="appointment-time-box">
                                            <strong>
                                                {String(remainingSecs).padStart(
                                                    2,
                                                    "0"
                                                )}
                                            </strong>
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
                                {appointment
                                    ? "변경할 약속 날짜와 시간을 선택해 주세요."
                                    : "약속할 날짜와 시간을 선택해 주세요."}
                            </p>

                            <AppointmentDateTimePicker
                                onConfirm={handleSaveAppointment}
                            />
                            {!isAppointmentLoaded && (
                                <p className="appointment-panel-error" role="status">
                                    약속 정보를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.
                                </p>
                            )}

                            {isSavingAppointment && (
                                <p className="appointment-panel-loading">
                                    약속 일시 저장 중...
                                </p>
                            )}

                            {appointmentError && (
                                <p
                                    className="appointment-panel-error"
                                    role="alert"
                                >
                                    {appointmentError}
                                </p>
                            )}
                        </div>
                    )}
                </section>
            )}


            {membersLoading && <p role="status">참여자 목록을 불러오는 중...</p>}
            {membersError && (
                <p role="alert" style={{ color: "red" }}>{membersError}</p>
            )}

            <RoomCard
                title={roomInfo?.title || "모임방"}
                code={roomInfo?.code || "------"}
                members={members.map((member) => ({
                    ...member,
                    profileImageUrl: profileImageUrls[member.userId] || null,
                }))}
                meetingPoints={meetingPoints}
                calculationError={calculationError}
                isCalculating={isCalculating}
                onChangeLocation={handleChangeLocation}
                onCalculate={handleCalculate}
                onSelectMeetingPoint={handleSelectMeetingPoint}
                selectedMeetingPoint={selectedMeetingPoint}
            />

            {/* 카테고리 + 주변 장소 추천 패널 */}
            <PlaceRecommendationPanel
                selectedMeetingPoint={selectedMeetingPoint}
                selectedCategory={selectedCategory}
                places={recommendedPlaces}
                isLoading={isSearchingPlaces}
                error={placeSearchError}
                selectedPlaceId={selectedRecommendedPlace?.id}
                onSelectCategory={handleSearchNearbyPlaces}
                onSelectPlace={handleSelectRecommendedPlace}
            />

            {/* 하단 선택 장소 상세 카드 */}
            <PlaceDetailCard
                place={selectedRecommendedPlace}
                category={selectedCategory}
                onShowOnMap={handleShowPlaceOnMap}
                onDirections={handleDirections}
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