import { useState } from "react";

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

export default function App() {
    const [session, setSession] = useState(readStoredSession);

    const [screen, setScreen] = useState(() => {
        const params = new URLSearchParams(window.location.search);

        if (params.get("mode") === "reset-password") {
            return "resetPassword";
        }

        return readStoredSession() ? "home" : TEST_SCREEN;
    });

    const [roomInfo, setRoomInfo] = useState(null);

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
        setRoomInfo(room);
        setScreen("map");
    };
    // 방 참여 상태를 유지한 채 홈으로 이동
    const handleGoHome = () => {
        setRoomInfo(null);
        setScreen("home");
    };

    // 로그아웃
    const handleLogout = () => {
        sessionStorage.removeItem(SESSION_KEY);

        setSession(null);
        setRoomInfo(null);
        setScreen("login");
    };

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
                    recentRooms={[]}
                    onEnterRoom={handleRoomEnter}
                    onMyPage={() => setScreen("mypage")}
                    onLogout={handleLogout}
                />
            );

        case "mypage":
            return (
                <MyPage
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