
import { useState } from "react";

import MapScreen from "./components/MapScreen";
import Signup from "./components/Signup";
import MyPage from "./components/MyPage";
import MemberList from "./components/MemberList";
import RoomCreate from "./components/RoomCreate";
import Home from "./components/Home";

// 처음 실행할 화면 선택
const TEST_SCREEN = "signup";

export default function App() {
    const [screen, setScreen] = useState(TEST_SCREEN);
    const [roomInfo, setRoomInfo] = useState(null);

    // 방 생성 성공
    const handleRoomCreateSuccess = (room) => {
        console.log("생성된 방:", room);

        setRoomInfo(room);
        setScreen("map");
    };

    // 방 생성 취소
    const handleCancel = () => {
        setScreen("map");
    };

    switch (screen) {
        case "signup":
            return <Signup />;

        case "mypage":
            return <MyPage />;

        case "members":
            return (
                <MemberList
                    members={[
                        {
                            userId: 1,
                            nickname: "김민지",
                            me: true,
                            isHost: true,
                            lat: 37.642952,
                            lng: 127.105476,
                            color: "#f4a6a6",
                            hasOrigin: true,
                        },
                        {
                            userId: 2,
                            nickname: "박민수",
                            isHost: false,
                            color: "#f6c9a0",
                            hasOrigin: false,
                        },
                        {
                            userId: 3,
                            nickname: "배준한",
                            isHost: false,
                            color: "#f7e27a",
                            hasOrigin: true,
                        },
                    ]}
                />
            );

        case "room":
            return (
                <RoomCreate
                    onCreateSuccess={handleRoomCreateSuccess}
                    onCancel={handleCancel}
                />
            );

        case "map":
            return <MapScreen roomInfo={roomInfo} />;

        default:
            return <MapScreen />;

        case "home":
            return (
                <Home
                    recentRooms={[
                        {
                            roomId: 1,
                            roomCode: "123456",
                            title: "친구들과 저녁 약속",
                        },
                        {
                            roomId: 2,
                            roomCode: "654321",
                            title: "대학교 팀 프로젝트",
                        },
                        {
                            roomId: 3,
                            roomCode: "987654",
                            title: "주말 모임",
                        },
                    ]}
                    onEnterRoom={(room) => {
                        setRoomInfo(room);
                        setScreen("map");
                    }}
                    onMyPage={() => setScreen("mypage")}
                />
            );
    }
}
