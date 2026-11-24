
import { useState } from "react";
import "./RoomCreate.css";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export default function RoomCreate({ accessToken, onCreateSuccess, onCancel }) {
    const [roomTitle, setRoomTitle] = useState("");
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();

        const title = roomTitle.trim();

        if (!title) {
            setError("모임 이름을 입력해주세요.");
            return;
        }

        setError("");
        setIsLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/rooms`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${accessToken}`,
                },
            });

            if (!response.ok) {
                throw new Error("방 생성에 실패했습니다. 서버 상태를 확인해주세요.");
            }

            const savedRoom = await response.json();

            if (!savedRoom.roomCode) {
                throw new Error("서버에서 방 코드를 받지 못했습니다.");
            }

            onCreateSuccess?.({
                title,
                code: savedRoom.roomCode,
                roomId: savedRoom.roomId,
            });

        } catch (err) {
            console.error("방 생성 오류:", err);
            setError(err.message || "방 생성 중 오류가 발생했습니다.");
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
                            placeholder="예: 주말 스터디"
                            disabled={isLoading}
                        />
                    </div>

                    {error && (
                        <p className="room-error-msg">{error}</p>
                    )}

                    <div className="room-btn-group">
                        <button
                            type="button"
                            className="btn-cancel"
                            onClick={onCancel}
                            disabled={isLoading}
                        >
                            취소
                        </button>

                        <button
                            type="submit"
                            className="btn-create"
                            disabled={isLoading}
                        >
                            {isLoading
                                ? "생성 중..."
                                : "방 생성하고 입장하기"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
