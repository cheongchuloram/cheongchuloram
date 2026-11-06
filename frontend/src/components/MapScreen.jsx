import { useState } from "react";
import MapView from "./MapView";
import RoomCard from "./RoomCard";
import LocationModal from "./LocationModal";
import "./MapScreen.css";


// 내부 글씨는 나중에 기능 추가할때 바꾸기

const members = [
  { name: "김민지 (나)", color: "#f4a6a6", address: "OO구 OO로 OO-OO", me: true },
  { name: "박민수", color: "#f6c9a0", address: "OO구 OO로 OO-OO" },
  { name: "배준한", color: "#f7e27a", address: "OO구 OO로 OO-OO" },
  { name: "김길규", color: "#b5e08a", address: "OO구 OO로 OO-OO" },
  { name: "윤나영", color: "#7fdce3", address: "OO구 OO로 OO-OO" },
];

export default function MapScreen() {
  const [isLocationOpen, setIsLocationOpen] = useState(false);

  return (
    <main className="map-screen">
      <MapView />

      <div className="top-buttons">
        <button className="btn-home">홈 화면으로</button>
        <button className="btn-exit">방 나가기</button>
      </div>

      <RoomCard
        title="민지 생일파티 🎂"
        code="123135"
        members={members}
        onChangeLocation={() => setIsLocationOpen(true)}
        onCalculate={() => {}}
      />

      {isLocationOpen && (
        <LocationModal
          onClose={() => setIsLocationOpen(false)}
          onConfirm={() => setIsLocationOpen(false)}
        />
      )}
    </main>
  );
}