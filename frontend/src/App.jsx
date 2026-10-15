import { useEffect, useState } from "react";
import LocationInput from "./components/LocationInput.jsx";

const API_URL = import.meta.env.VITE_API_URL;

export default function App() {
  const [result, setResult] = useState("확인 중...");

  useEffect(() => {
    fetch(`${API_URL}/api/v1/health`)
      .then((res) => res.text())
      .then((text) => setResult(text))
      .catch((err) => setResult("연결 실패: " + err.message));
  }, []);

  async function handleSearch() {
    throw new Error("장소 검색은 카카오맵 Services 연동 후 사용할 수 있습니다.");
  }

  async function handleLocate() {
    throw new Error("현재 위치 조회는 Geolocation 연동 후 사용할 수 있습니다.");
  }

  return (
    <div style={{ padding: 24 }}>
      <h1>오작교 장소 검색</h1>
      <LocationInput onSearch={handleSearch} onLocate={handleLocate} />
      <h2>Health Check</h2>
      <p>API 주소: {API_URL || "(환경변수 없음)"}</p>
      <p>응답: {result}</p>
    </div>
  );
}