import { useState } from "react";
import { UserRound, LogOut } from "lucide-react";
import "./Home.css";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export default function Home({
                                 accessToken = null,
                                 recentRooms = [],
                                 onEnterRoom,
                                 onMyPage,
                                 onLogout,
                             }) {
    const [inviteCode, setInviteCode] = useState("");
    const [roomTitle, setRoomTitle] = useState("");
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState("error");

    const showError = (text) => {
        setMessageType("error");
        setMessage(text);
    };

    const showInfo = (text) => {
        setMessageType("info");
        setMessage(text);
    };

    const requestJoin = async (code) => {
        if (!/^\d{6}$/.test(code)) {
            showError("초대 코드는 숫자 6자리여야 합니다.");
            return;
        }

        if (!accessToken) {
            showError("방 참여에는 로그인이 필요합니다.");
            return;
        }
        setLoading(true);
        setMessage("");

        try {
            const response = await fetch(
                `${API_URL}/api/rooms/${code}/join`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                    },
                }
            );

            if (!response.ok) {
                if (response.status === 400) {
                    throw new Error("초대 코드 형식을 확인해주세요.");
                }
                if (response.status === 401 || response.status === 403) {
                    throw new Error("로그인 인증이 필요합니다.");
                }
                if (response.status === 404) {
                    throw new Error("존재하지 않는 방입니다.");
                }
                throw new Error("방 참여 요청에 실패했습니다.");
            }

            const result = await response.json();

            if (result.joined !== true) {
                throw new Error("방 참여 결과를 확인할 수 없습니다.");
            }

            onEnterRoom?.({
                roomId: result.roomId,
                code: result.roomCode,
                newlyJoined: result.newlyJoined,
            });
        } catch (error) {
            showError(error.message || "오류가 발생했습니다.");
        } finally {
            setLoading(false);
        }
    };

    const handleJoin = () => requestJoin(inviteCode);

    const handleCreate = async () => {
        const title = roomTitle.trim();
        if (!accessToken) {
            showError("방을 생성하려면 로그인이 필요합니다.");
            return;
        }

        if (!title) {
            showError("방 제목을 입력해주세요.");
            return;
        }

        if (title.length > 50) {
            showError("방 제목은 50자 이하로 입력해주세요.");
            return;
        }

        setLoading(true);
        setMessage("");

        try {
            const response = await fetch(`${API_URL}/api/rooms`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                },
            });

            if (!response.ok) {
                throw new Error("방 생성에 실패했습니다.");
            }

            const result = await response.json();

            if (!result.roomCode) {
                throw new Error("방 코드를 확인할 수 없습니다.");
            }

            // 현재 백엔드는 방 제목을 저장하지 않음.
            if (result.roomId == null) {
                throw new Error("서버에서 방 ID를 받지 못했습니다.");
            }

            onEnterRoom?.({
                roomId: result.roomId,
                code: result.roomCode,
                title,
                created: true,
            });

            showInfo(`방이 생성되었습니다. 초대 코드: ${result.roomCode}`);
            setRoomTitle("");
        } catch (error) {
            showError(error.message || "오류가 발생했습니다.");
        } finally {
            setLoading(false);
        }
    };

    const handleCodeChange = (index, value) => {
        const digit = value.replace(/\D/g, "").slice(-1);
        const chars = inviteCode.padEnd(6, " ").split("");

        chars[index] = digit || " ";
        setInviteCode(chars.join("").trimEnd());
        setMessage("");

        if (digit && index < 5) {
            document.getElementById(`oj-code-${index + 1}`)?.focus();
        }
    };

    const handleCodeKeyDown = (index, event) => {
        if (event.key === "Backspace") {
            const chars = inviteCode.padEnd(6, " ").split("");

            if (!chars[index]?.trim() && index > 0) {
                chars[index - 1] = " ";
                setInviteCode(chars.join("").trimEnd());
                document.getElementById(`oj-code-${index - 1}`)?.focus();
            }
        }
    };

    const handleCodePaste = (event) => {
        event.preventDefault();

        const pasted = event.clipboardData
            .getData("text")
            .replace(/\D/g, "")
            .slice(0, 6);

        setInviteCode(pasted);
        document.getElementById(
            `oj-code-${Math.min(pasted.length, 5)}`
        )?.focus();
    };

    return (
        <div className="oj-home">

            <header className="oj-home-header">
                <div className="oj-home-actions">
                    <button
                        className="oj-home-icon-button"
                        type="button"
                        onClick={onMyPage}
                        aria-label="마이페이지"
                        title="마이페이지"
                    >
                        <UserRound size={22} />
                    </button>

                    <button
                        className="oj-home-icon-button"
                        type="button"
                        onClick={onLogout}
                        aria-label="로그아웃"
                        title="로그아웃"
                    >
                        <LogOut size={22} />
                    </button>
                </div>
            </header>

            <main className="oj-home-layout">
                <section className="oj-home-left">
                    <h2>모임방 참여하기</h2>

                    <div className="oj-home-join">
                        <label>초대 코드가 있으신가요?</label>

                        <div className="oj-code-inputs">
                            {Array.from({ length: 6 }).map((_, index) => (
                                <input
                                    key={index}
                                    id={`oj-code-${index}`}
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={1}
                                    value={inviteCode[index]?.trim() || ""}
                                    onChange={(event) =>
                                        handleCodeChange(index, event.target.value)
                                    }
                                    onKeyDown={(event) =>
                                        handleCodeKeyDown(index, event)
                                    }
                                    onPaste={handleCodePaste}
                                    aria-label={`초대 코드 ${index + 1}번째 숫자`}
                                    disabled={loading}
                                />
                            ))}
                        </div>

                        <button
                            className="oj-home-primary"
                            onClick={handleJoin}
                            disabled={loading || inviteCode.length !== 6}
                            type="button"
                        >
                            {loading ? "처리 중..." : "코드로 입장하기"}
                        </button>
                    </div>

                    <div className="oj-home-separator" />

                    <section className="oj-home-create">
                        <h2>새 방 만들기</h2>

                        <label htmlFor="oj-room-title">
                            방 제목 <span className="oj-required">*</span>
                        </label>

                        <input
                            id="oj-room-title"
                            type="text"
                            value={roomTitle}
                            onChange={(event) => {
                                setRoomTitle(event.target.value);
                                setMessage("");
                            }}
                            placeholder="type here..."
                            maxLength={50}
                            disabled={loading}
                        />

                        <button
                            className="oj-home-primary"
                            onClick={handleCreate}
                            disabled={loading || !roomTitle.trim()}
                            type="button"
                        >
                            새로운 모임 생성하기
                        </button>
                    </section>

                    {message && (
                        <p
                            className={`oj-home-message ${messageType}`}
                            role="status"
                        >
                            {message}
                        </p>
                    )}
                </section>

                <section className="oj-home-right">
                    <h2>이전 방 참여하기</h2>

                    <div className="oj-recent-list">
                        {recentRooms.length === 0 ? (
                            <div className="oj-recent-empty">
                                <p>아직 참여한 모임방이 없습니다.</p>
                                <span>
                  로그인 및 최근 참여 방 조회 API 연동 후
                  이곳에 목록이 표시됩니다.
                </span>
                            </div>
                        ) : (
                            recentRooms.map((room) => (
                                <article
                                    className="oj-recent-card"
                                    key={room.roomId ?? room.roomCode}
                                >
                                    <div className="oj-recent-details">
                                        <strong>
                                            {room.title || "이름 없는 모임"}
                                        </strong>
                                        <span>참여코드: {room.roomCode}</span>
                                    </div>

                                    <button
                                        className="oj-home-primary"
                                        type="button"
                                        onClick={() => requestJoin(room.roomCode)}
                                        disabled={loading}
                                    >
                                        입장하기
                                    </button>
                                </article>
                            ))
                        )}
                    </div>
                </section>
            </main>
        </div>
    );
}
