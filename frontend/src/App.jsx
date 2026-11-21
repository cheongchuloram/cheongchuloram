import { useCallback, useEffect, useState } from "react";

import Login from "./components/Login";
import Signup from "./components/Signup";
import Home from "./components/Home";
import MyPage from "./components/MyPage";
import MemberList from "./components/MemberList";
import RoomCreate from "./components/RoomCreate";
import MapScreen from "./components/MapScreen";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const ROOM_TITLES_KEY = "ccer_room_titles";
const TEST_SCREEN = "login";

function readRoomTitles() {
    try {
        return JSON.parse(localStorage.getItem(ROOM_TITLES_KEY) || "{}");
    } catch {
        return {};
    }
}

function saveRoomTitle(code, title) {
    if (!code || !title) return;
    try {
        const current = readRoomTitles();
        current[code] = title;
        localStorage.setItem(ROOM_TITLES_KEY, JSON.stringify(current));
    } catch {
        // ignore storage errors
    }
}

export default function App() {
    const [screen, setScreen] = useState(TEST_SCREEN);
    const [roomInfo, setRoomInfo] = useState(null);
    const [recentRooms, setRecentRooms] = useState([]);

    const [user, setUser] = useState(null);
    const [accessToken, setAccessToken] = useState(null);

    const fetchMyRooms = useCallback(async (token) => {
        if (!token) {
            setRecentRooms([]);
            return;
        }

        try {
            const response = await fetch(`${API_URL}/api/rooms/my`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (!response.ok) return;

            const data = await response.json();
            const titles = readRoomTitles();
            const list = Array.isArray(data)
                ? data.map((item) => ({
                    roomId: item.roomId,
                    roomCode: item.roomCode,
                    title: item.title || titles[item.roomCode] || `모임방 (${item.roomCode})`,
                }))
                : [];
            setRecentRooms(list);
        } catch (error) {
            console.error("내 참여 방 목록 조회 실패:", error);
        }
    }, []);

    useEffect(() => {
        if (screen === "home" && accessToken) {
            fetchMyRooms(accessToken);
        }
    }, [screen, accessToken, fetchMyRooms]);

    const handleLoginSuccess = (loginData) => {
        setUser({
            email: loginData.email,
        });
        setAccessToken(loginData.accessToken);
        setScreen("home");
    };

    const handleRoomEnter = (room) => {
        if (room?.code && room?.title) {
            saveRoomTitle(room.code, room.title);
        }
        setRoomInfo(room);
        setScreen("map");
    };

    const handleLogout = () => {
        setUser(null);
        setAccessToken(null);
        setRoomInfo(null);
        setRecentRooms([]);
        setScreen("login");
    };

    switch (screen) {
        case "login":
            return (
                <Login
                    onLoginSuccess={handleLoginSuccess}
                    onSignup={() => setScreen("signup")}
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
                    onEnterRoom={handleRoomEnter}
                    onMyPage={() => setScreen("mypage")}
                />
            );

        case "mypage":
            return <MyPage onBack={() => setScreen("home")} />;

        case "members":
            return <MemberList members={[]} />;

        case "room":
            return (
                <RoomCreate
                    onCreateSuccess={handleRoomEnter}
                    onCancel={() => setScreen("home")}
                />
            );

        case "map":
            return (
                <MapScreen
                    roomInfo={roomInfo}
                    accessToken={accessToken}
                    onHome={() => setScreen("home")}
                    onExitRoom={(exitedCode) => {
                        setRoomInfo(null);
                        if (exitedCode) {
                            setRecentRooms((prev) =>
                                prev.filter((r) => r.roomCode !== exitedCode)
                            );
                        }
                        setScreen("home");
                        if (accessToken) {
                            fetchMyRooms(accessToken);
                        }
                    }}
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