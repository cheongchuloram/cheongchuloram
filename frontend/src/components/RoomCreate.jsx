import React, { useState } from "react";
import "./RoomCreate.css";

export default function RoomCreate({ onCreateSuccess, onCancel }) {
    const [roomTitle, setRoomTitle] = useState("");
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false); // 로딩 상태 추가

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!roomTitle.trim()) {
            setError("모임 이름을 입력해주세요.");
            return;
        }

        setError("");
        setIsLoading(true);

        try {
            // 스프링 부트 백엔드 API로 방 생성 요청 전송
            const response = await fetch("http://localhost:8080/api/rooms", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ title: roomTitle }),
            });

            if (!response.ok) {
                throw new Error("서버와의 통신이 원활하지 않습니다. 방 생성에 실패했습니다.");
            }

            const savedRoom = await response.json();
            console.log("DB 저장 성공 및 방 생성 완료:", savedRoom);

            // 부모 컴포넌트(App.jsx)로 서버에서 받은 데이터(roomCode, title) 전달
            if (onCreateSuccess) {
                onCreateSuccess({
                    title: savedRoom.title,
                    code: savedRoom.roomCode,
                });
            }
        } catch (err) {
            console.error("방 생성 에러:", err);
            setError(err.message || "오류가 발생했습니다. 백엔드 서버를 확인해주세요.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="room-create-wrapper">
            <div className="room-create-card">
                <div className="room-create-header">
                    <h2>새로운 모임 만들기</h2>
                    <p>친구들과 만날 중간 지점을 찾기 위한 방을 생성합니다.</p>
                </div>

                <form onSubmit={handleSubmit} className="room-create-form">
                    <div className="input-group">
                        <label htmlFor="roomTitle">모임 이름</label>
                        <input
                            type="text"
                            id="roomTitle"
                            value={roomTitle}
                            onChange={(e) => setRoomTitle(e.target.value)}
                            placeholder="예: 민지 생일파티 🎂, 주말 알고리즘 스터디"
                            disabled={isLoading}
                        />
                    </div>

                    {error && <p className="room-error-msg">{error}</p>}

                    <div className="room-btn-group">
                        <button type="button" className="btn-cancel" onClick={onCancel} disabled={isLoading}>
                            취소
                        </button>
                        <button type="submit" className="btn-create" disabled={isLoading}>
                            {isLoading ? "생성 중..." : "방 생성하고 입장하기"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}