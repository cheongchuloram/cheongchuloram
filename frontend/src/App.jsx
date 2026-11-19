
import { useState } from "react";

import MapScreen from "./components/MapScreen";
import RoomCreate from "./components/RoomCreate";
import Signup from "./components/Signup";
import MyPage from "./components/MyPage";
import MemberList from "./components/MemberList";

export default function App() {
    const [screen, setScreen] = useState("roomCreate");
    const [roomInfo, setRoomInfo] = useState(null);

    // 방 생성 성공 시 지도 화면으로 이동
    const handleRoomCreateSuccess = (room) => {
        setRoomInfo(room);
        setScreen("map");
    };

    // 방 생성 취소 시 기존 지도 화면으로 이동
    const handleCancel = () => {
        setScreen("map");
    };

    if (screen === "roomCreate") {
        return (
            <RoomCreate
                onCreateSuccess={handleRoomCreateSuccess}
                onCancel={handleCancel}
            />
        );
    }

    return (
        <MapScreen roomInfo={roomInfo} />
    );
}
