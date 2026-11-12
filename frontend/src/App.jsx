import { useState, useEffect } from "react";
import Login from "./components/Login";
import RoomCreate from "./components/RoomCreate";
import MapScreen from "./components/MapScreen";
import "./App.css";

export default function App() {
  const [step, setStep] = useState("login"); // "login" | "roomCreate" | "map"
  const [userInfo, setUserInfo] = useState(null);
  const [roomInfo, setRoomInfo] = useState(null);

  // 앱이 켤 때 localStorage에 저장된 유저 정보가 있는지 확인 (새로고침해도 로그인 유지)
  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      setUserInfo(JSON.parse(savedUser));
      setStep("roomCreate"); // 로그인 되어있다면 방 생성 화면부터 시작
    }
  }, []);

  // 로그인 성공 시
  const handleLoginSuccess = (user) => {
    setUserInfo(user);
    setStep("roomCreate");
  };

  // 방 생성 성공 시
  const handleRoomCreateSuccess = (room) => {
    setRoomInfo(room);
    setStep("map");
  };

  // 💡 로그아웃 기능 구현
  const handleLogout = () => {
    localStorage.removeItem("user"); // 저장된 세션 삭제
    setUserInfo(null);
    setRoomInfo(null);
    setStep("login"); // 로그인 화면으로 강제 이동
  };

  return (
      <div className="App">
        {step === "login" && (
            <Login onLoginSuccess={handleLoginSuccess} />
        )}

        {step === "roomCreate" && (
            <RoomCreate
                onCreateSuccess={handleRoomCreateSuccess}
                onCancel={handleLogout} // 취소 시 로그아웃 처리 또는 홈으로
            />
        )}

        {step === "map" && (
            <MapScreen
                userInfo={userInfo}
                roomInfo={roomInfo}
                onLogout={handleLogout} // 지도 화면 컴포넌트에서도 로그아웃 버튼에 연결할 수 있도록 전달
            />
        )}
      </div>
  );
}