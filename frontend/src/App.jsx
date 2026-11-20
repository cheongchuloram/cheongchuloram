
import { useState } from "react";

import Login from "./components/Login";
import Signup from "./components/Signup";
import Home from "./components/Home";
import MyPage from "./components/MyPage";
import MemberList from "./components/MemberList";
import RoomCreate from "./components/RoomCreate";
import MapScreen from "./components/MapScreen";

const TEST_SCREEN = "login";

export default function App() {
    const [screen, setScreen] = useState(TEST_SCREEN);
    const [roomInfo, setRoomInfo] = useState(null);

    // 실제 로그인 사용자 정보
    const [user, setUser] = useState(null);
    const [accessToken, setAccessToken] = useState(null);

    // 로그인 성공
    const handleLoginSuccess = (loginData) => {
        setUser({
            email: loginData.email,
        });

        setAccessToken(loginData.accessToken);
        setScreen("home");
    };

    // 방 생성 또는 참여 성공
    const handleRoomEnter = (room) => {
        setRoomInfo(room);
        setScreen("map");
    };

    // 로그아웃
    const handleLogout = () => {
        setUser(null);
        setAccessToken(null);
        setRoomInfo(null);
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
                    recentRooms={[]}
                    onEnterRoom={handleRoomEnter}
                    onMyPage={() => setScreen("mypage")}
                />
            );

        case "mypage":
            return <MyPage />;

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