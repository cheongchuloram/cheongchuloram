import { useEffect, useState } from "react";

import Login from "./components/Login";
import Signup from "./components/Signup";
import Home from "./components/Home";
import MyPage from "./components/MyPage";
import MemberList from "./components/MemberList";
import RoomCreate from "./components/RoomCreate";
import MapScreen from "./components/MapScreen";
import FindAccount from "./components/FindAccount";
import ResetPassword from "./components/ResetPassword";

const TEST_SCREEN = "login";

const SESSION_KEY = "ojakgyo_session";
// 새로고침해도 보던 방으로 돌아오도록 저장 (탭을 닫으면 사라짐)
const ROOM_KEY = "ojakgyo_room";
const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

// 새로고침할 때 저장된 로그인 정보 복원
function readStoredSession() {
    try {
        const saved = sessionStorage.getItem(SESSION_KEY);
        if (!saved) return null;

        const session = JSON.parse(saved);

        if (
            !session?.accessToken ||
            !session?.user?.email ||
            !Number.isFinite(session.expiresAt) ||
            Date.now() >= session.expiresAt
        ) {
            sessionStorage.removeItem(SESSION_KEY);
            return null;
        }

        return session;
    } catch {
        sessionStorage.removeItem(SESSION_KEY);
        return null;
    }
}

function readStoredRoom() {
    try {
        const room = JSON.parse(sessionStorage.getItem(ROOM_KEY));
        return room?.roomId ? room : null;
    } catch {
        sessionStorage.removeItem(ROOM_KEY);
        return null;
    }
}

export default function App() {
    const [session, setSession] = useState(readStoredSession);

    const [screen, setScreen] = useState(() => {
        const params = new URLSearchParams(window.location.search);

        if (params.get("mode") === "reset-password") {
            return "resetPassword";
        }

        if (!readStoredSession()) return TEST_SCREEN;
        return readStoredRoom() ? "map" : "home";
    });

    const [roomInfo, setRoomInfo] = useState(() =>
        readStoredSession() ? readStoredRoom() : null
    );
    const [recentRooms, setRecentRooms] = useState([]);
    const [recentRoomsLoading, setRecentRoomsLoading] = useState(false);
    const [recentRoomsError, setRecentRoomsError] = useState("");

// 저장된 세션에서 사용자 및 토큰 가져오기
    const user = session?.user ?? null;
    const accessToken = session?.accessToken ?? null;


    // 로그인 성공

    const handleLoginSuccess = (loginData) => {
        const expiresIn = Number(loginData.expiresIn);

        const expiresAt =
            Number.isFinite(expiresIn) && expiresIn > 0
                ? Date.now() + expiresIn * 1000
                : null;

        const nextSession = {
            user: {
                email: loginData.email,
            },
            accessToken: loginData.accessToken,
            expiresAt,
        };

        setSession(nextSession);

        // 유효기간이 확인된 세션만 저장
        if (expiresAt !== null) {
            sessionStorage.setItem(
                SESSION_KEY,
                JSON.stringify(nextSession)
            );
        } else {
            sessionStorage.removeItem(SESSION_KEY);
        }

        setScreen("home");
    };
    // 방 생성 또는 참여 성공
    const handleRoomEnter = (room) => {
        sessionStorage.setItem(ROOM_KEY, JSON.stringify(room));
        setRoomInfo(room);
        setScreen("map");
    };
    // 방 참여 상태를 유지한 채 홈으로 이동
    const handleGoHome = () => {
        sessionStorage.removeItem(ROOM_KEY);
        setRoomInfo(null);
        setScreen("home");
    };

    // 로그아웃
    const handleLogout = () => {
        sessionStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(ROOM_KEY);

        setSession(null);
        setRoomInfo(null);
        setScreen("login");
    };
    useEffect(() => {
        if (screen !== "home") {
            return;
        }

        if (!accessToken) {
            setRecentRooms([]);
            setRecentRoomsError("");
            return;
        }

        const controller = new AbortController();

        const loadRecentRooms = async () => {
            setRecentRoomsLoading(true);
            setRecentRoomsError("");

            try {
                const response = await fetch(
                    `${API_URL}/api/rooms/my`,
                    {
                        method: "GET",
                        headers: {
                            Authorization: `Bearer ${accessToken}`,
                        },
                        signal: controller.signal,
                    }
                );

                if (!response.ok) {
                    throw new Error(
                        response.status === 401 ||
                        response.status === 403
                            ? "로그인 인증이 만료되었습니다."
                            : "이전 방 참여 이력을 불러오지 못했습니다."
                    );
                }

                const rooms = await response.json();

                if (!Array.isArray(rooms)) {
                    throw new Error(
                        "서버에서 올바른 방 목록을 받지 못했습니다."
                    );
                }

                if (!controller.signal.aborted) {
                    setRecentRooms(rooms);
                }

            } catch (error) {
                if (controller.signal.aborted) {
                    return;
                }

                setRecentRooms([]);
                setRecentRoomsError(
                    error.message ||
                    "참여 이력 조회 중 오류가 발생했습니다."
                );

            } finally {
                if (!controller.signal.aborted) {
                    setRecentRoomsLoading(false);
                }
            }
        };

        loadRecentRooms();

        return () => controller.abort();
    }, [screen, accessToken]);

    switch (screen) {
        case "login":
            return (
                <Login
                    onLoginSuccess={handleLoginSuccess}
                    onSignup={() => setScreen("signup")}
                    onFindAccount={() => setScreen("findAccount")}
                />
            );

        case "findAccount":
            return (
                <FindAccount
                    onBack={() => setScreen("login")}
                />
            );

        case "resetPassword":
            return (
                <ResetPassword
                    onBack={() => {
                        window.history.replaceState(null, "", "/");
                        setScreen("login");
                    }}
                    onSuccess={() => {
                        window.history.replaceState(null, "", "/");
                        setScreen("login");
                    }}
                />
            );

        case "signup":
            return (
                <Signup
                    onBackToLogin={() => setScreen("login")}
                />
            );

        case "home":
            return (
                <Home
                    accessToken={accessToken}
                    recentRooms={recentRooms}
                    recentRoomsLoading={recentRoomsLoading}
                    recentRoomsError={recentRoomsError}
                    onEnterRoom={handleRoomEnter}
                    onMyPage={() => setScreen("mypage")}
                    onLogout={handleLogout}
                />
            );

        case "mypage":
            return (
                <MyPage
                    accessToken={accessToken}
                    loginEmail={user?.email || ""}
                    onBack={() => setScreen("home")}
                />
            );

        case "members":
            return <MemberList members={[]} />;

        case "room":
            return (
                <RoomCreate
                    accessToken={accessToken}
                    onCreateSuccess={handleRoomEnter}
                    onCancel={() => setScreen("home")}
                />
            );

        case "map":
            return (
                <MapScreen
                    roomInfo={roomInfo}
                    accessToken={accessToken}
                    onGoHome={handleGoHome}
                    onLeaveRoom={handleGoHome}
                />
            );

        default:
            return (
                <Login
                    onLoginSuccess={handleLoginSuccess}
                />
            );
    }
}