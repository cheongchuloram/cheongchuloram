// import { useEffect, useState } from "react";

// const API_URL = import.meta.env.VITE_API_URL;

// export default function App() {
//   const [result, setResult] = useState("확인 중...");

//   useEffect(() => {
//     fetch(`${API_URL}/api/v1/health`)
//       .then((res) => res.text())
//       .then((text) => setResult(text))
//       .catch((err) => setResult("연결 실패: " + err.message));
//   }, []);

//   return (
//     <div style={{ padding: 24 }}>
//       <h1>Health Check</h1>
//       <p>API 주소: {API_URL || "(환경변수 없음)"}</p>
//       <p>응답: {result}</p>
//     </div>
//   );
// }

import MapScreen from "./components/MapScreen";
import Signup from "./components/Signup";
import MyPage from "./components/MyPage";

export default function App() {
  //return <MapScreen />; // 기존 지도 화면
  return <Signup />;       // 회원가입 화면 테스트
  //return <MyPage />;
}