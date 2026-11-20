
import { useState } from "react";
import "./RoomJoin.css";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export default function RoomJoin({
                                     accessToken,
                                     onJoinSuccess,
                                     onCancel
                                 }) {
    const [roomCode, setRoomCode] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleCodeChange = (e) => {
        const value = e.target.value.replace(/\D/g, "").slice(0, 6);
        setRoomCode(value);
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!/^\d{6}$/.test(roomCode)) {
            setError("초대 코드는 6자리 숫자여야 합니다.");
            return;
        }

        if (!accessToken) {
            setError("로그인 정보가 없습니다. 먼저 로그인해주세요.");
            return;
        }

        setLoading(true);
        setError("");

        try {
            const response = await fetch(
                `${API_URL}/api/rooms/${roomCode}/join`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                    },
                }
            );

            if (!response.ok) {
                if (response.status === 400) {
                    throw new Error("초대 코드 형식이 올바르지 않습니다.");
                }

                if (response.status === 401 ||
                    response.status === 403) {
                    throw new Error("로그인이 만료되었거나 인증에 실패했습니다.");
                }

                if (response.status === 404) {
                    throw new Error("존재하지 않는 방입니다.");
                }

                throw new Error("방 참여에 실패했습니다.");
            }

            const result = await response.json();

            if (!result.joined || !result.roomId) {
                throw new Error("방 참여 결과를 확인할 수 없습니다.");
            }

            onJoinSuccess?.({
                roomId: result.roomId,
                code: result.roomCode,
                newlyJoined: result.newlyJoined,
            });
        } catch (err) {
            console.error("방 참여 오류:", err);
            setError(err.message || "오류가 발생했습니다.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="room-join-wrapper">
            <div className="room-join-card">
                <div className="room-join-header">
                    <h2>초대 코드로 참여하기</h2>
                    <p>친구에게 받은 6자리 초대 코드를 입력해주세요.</p>
                </div>

                <form onSubmit={handleSubmit}>
                    <label htmlFor="inviteCode">초대 코드</label>
                    <input
                        id="inviteCode"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={roomCode}
                        onChange={handleCodeChange}
                        placeholder="6자리 숫자 입력"
                        disabled={loading}
                        autoComplete="off"
                    />

                    {error && (
                        <p className="room-join-error">{error}</p>
                    )}

                    <div className="room-join-buttons">
                        <button
                            type="button"
                            onClick={onCancel}
                            disabled={loading}
                        >
                            취소
                        </button>

                        <button
                            type="submit"
                            disabled={loading || roomCode.length !== 6}
                        >
                            {loading ? "참여 중..." : "방 참여하기"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
