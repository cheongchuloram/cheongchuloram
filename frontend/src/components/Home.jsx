import { useState } from "react";
import { UserRound, LogOut, UsersRound, History } from "lucide-react";
import "./Home.css";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export default function Home({
                                 accessToken = null,
                                 recentRooms = [],
                                 recentRoomsLoading = false,
                                 recentRoomsError = "",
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

    const requestJoin = async (code, roomTitle = null) => {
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

                if (
                    response.status === 401 ||
                    response.status === 403
                ) {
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

            // 방 참여 응답에는 제목이 없으므로 기존 방 조회 API에서 가져온다.
            // 제목 조회에 실패해도 참여 자체는 정상적으로 완료한다.
            let joinedRoomTitle = roomTitle || result.title || null;
            if (!joinedRoomTitle) {
                try {
                    const roomResponse = await fetch(
                        `${API_URL}/api/rooms/${encodeURIComponent(result.roomCode || code)}`
                    );
                    if (roomResponse.ok) {
                        const roomDetails = await roomResponse.json();
                        joinedRoomTitle = roomDetails.title || null;
                    }
                } catch (lookupError) {
                    console.warn("방 제목 조회 실패:", lookupError);
                }
            }

            onEnterRoom?.({
                roomId: result.roomId,
                code: result.roomCode,
                newlyJoined: result.newlyJoined,
                title: joinedRoomTitle,
            });
        } catch (error) {
            showError(error.message || "오류가 발생했습니다.");
        } finally {
            setLoading(false);
        }
    };

    const handleJoin = () => {
        requestJoin(inviteCode);
    };

    // =========================================
    // 새 방 생성
    // =========================================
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
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    title: title.trim(),
                }),
            });

            if (!response.ok) {
                throw new Error("방 생성에 실패했습니다.");
            }

            const result = await response.json();

            if (!result.roomCode) {
                throw new Error("방 코드를 확인할 수 없습니다.");
            }

            if (result.roomId == null) {
                throw new Error(
                    "서버에서 방 ID를 받지 못했습니다."
                );
            }

            // 현재 백엔드는 방 제목을 저장하지 않음
            onEnterRoom?.({
                roomId: result.roomId,
                code: result.roomCode,
                title,
                created: true,
            });

            showInfo(
                `방이 생성되었습니다. 초대 코드: ${result.roomCode}`
            );

            setRoomTitle("");
        } catch (error) {
            showError(error.message || "오류가 발생했습니다.");
        } finally {
            setLoading(false);
        }
    };

    // =========================================
    // 초대 코드 입력
    // =========================================
    const handleCodeChange = (index, value) => {
        const digit = value.replace(/\D/g, "").slice(-1);

        const chars = inviteCode.padEnd(6, " ").split("");

        chars[index] = digit || " ";

        setInviteCode(chars.join("").trimEnd());
        setMessage("");

        if (digit && index < 5) {
            document
                .getElementById(`oj-code-${index + 1}`)
                ?.focus();
        }
    };

    const handleCodeKeyDown = (index, event) => {
        if (event.key === "Backspace") {
            const chars = inviteCode.padEnd(6, " ").split("");

            if (!chars[index]?.trim() && index > 0) {
                chars[index - 1] = " ";

                setInviteCode(chars.join("").trimEnd());

                document
                    .getElementById(`oj-code-${index - 1}`)
                    ?.focus();
            }
        }

        if (event.key === "Enter") {
            event.preventDefault();

            if (/^\d{6}$/.test(inviteCode) && !loading) {
                handleJoin();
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
        setMessage("");

        document
            .getElementById(
                `oj-code-${Math.min(pasted.length, 5)}`
            )
            ?.focus();
    };

    // =========================================
    // 홈 화면 UI
    // =========================================
    return (
        <div className="oj-home">
            {/* 상단 헤더 */}
            <header className="oj-home-header">
                <div className="oj-home-brand">
                    <h1>오작교</h1>
                    <p>우리 모두의 공평한 만남을 위해</p>
                </div>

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

            {/* 메인 콘텐츠 */}
            <main className="oj-home-layout">
                {/* 왼쪽: 방 참여 및 생성 */}
                <section className="oj-home-left">
                    {/* 모임방 참여 */}
                    <div className="oj-home-join">
                        <div className="oj-home-section-title">
                            <h2>모임방 참여하기</h2>
                            <p>
                                초대 코드가 있으신가요?
                            </p>
                        </div>

                        <div className="oj-code-inputs">
                            {Array.from({ length: 6 }).map(
                                (_, index) => (
                                    <input
                                        key={index}
                                        id={`oj-code-${index}`}
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={1}
                                        value={
                                            inviteCode[index]?.trim() || ""
                                        }
                                        onChange={(event) =>
                                            handleCodeChange(
                                                index,
                                                event.target.value
                                            )
                                        }
                                        onKeyDown={(event) =>
                                            handleCodeKeyDown(
                                                index,
                                                event
                                            )
                                        }
                                        onPaste={handleCodePaste}
                                        aria-label={`초대 코드 ${index + 1}번째 숫자`}
                                        disabled={loading}
                                    />
                                )
                            )}
                        </div>

                        <button
                            type="button"
                            className="oj-home-primary"
                            onClick={handleJoin}
                            disabled={
                                loading ||
                                !/^\d{6}$/.test(inviteCode)
                            }
                        >
                            {loading
                                ? "처리 중..."
                                : "코드로 입장하기"}
                        </button>
                    </div>

                    {/* 구분선 */}
                    <div className="oj-home-separator" />

                    {/* 새 방 만들기 */}
                    <section className="oj-home-create">
                        <div className="oj-home-section-title">
                            <h2>새 방 만들기</h2>
                        </div>

                        <label htmlFor="oj-room-title">
                            방 제목{" "}
                            <span className="oj-required">
                                *
                            </span>
                        </label>

                        <input
                            id="oj-room-title"
                            type="text"
                            value={roomTitle}
                            onChange={(event) => {
                                setRoomTitle(event.target.value);
                                setMessage("");
                            }}
                            onKeyDown={(event) => {
                                if (
                                    event.key === "Enter" &&
                                    roomTitle.trim() &&
                                    !loading
                                ) {
                                    handleCreate();
                                }
                            }}
                            placeholder="모임 이름을 입력해주세요"
                            maxLength={50}
                            disabled={loading}
                        />

                        <button
                            type="button"
                            className="oj-home-primary"
                            onClick={handleCreate}
                            disabled={
                                loading ||
                                !roomTitle.trim()
                            }
                        >
                            {loading
                                ? "처리 중..."
                                : "새로운 모임 생성하기"}
                        </button>
                    </section>

                    {/* 성공 / 오류 메시지 */}
                    {message && (
                        <p
                            className={`oj-home-message ${messageType}`}
                            role="status"
                        >
                            {message}
                        </p>
                    )}
                </section>

                {/* 오른쪽: 이전 방 참여 이력 */}
                <section className="oj-home-right">
                    <div className="oj-home-recent-header">
                        <h2>이전 방 참여 이력</h2>
                        <History
                            size={22}
                            className="oj-history-icon"
                        />
                    </div>
                    <div className="oj-recent-list">
                        {recentRoomsLoading ? (
                            <div className="oj-recent-empty">
                                <p>참여한 모임방을 불러오는 중입니다...</p>
                            </div>
                        ) : recentRoomsError ? (
                            <div className="oj-recent-empty">
                                <p>참여 이력을 불러오지 못했습니다.</p>
                                <span role="alert">{recentRoomsError}</span>
                            </div>
                        ) : recentRooms.length === 0 ? (
                            <div className="oj-recent-empty">
                                <div className="oj-recent-empty-icon">
                                    <UsersRound size={32} />
                                </div>

                                <p>아직 참여한 모임방이 없습니다.</p>
                                <span>
                모임에 참여하면 이곳에
                <br />
                목록이 표시됩니다.
            </span>
                            </div>
                        ) : (
                            recentRooms.map((room) => (
                                <article
                                    className="oj-recent-card"
                                    key={room.roomId}
                                >
                                    <div className="oj-recent-details">
                                        <strong>
                                            {room.title || `모임방 #${room.roomId}`}
                                        </strong>

                                        <span>
                        참여코드: {room.roomCode}
                    </span>
                                    </div>

                                    <button
                                        type="button"
                                        className="oj-home-primary"
                                        onClick={() => requestJoin(room.roomCode, room.title)}
                                        disabled={loading}
                                    >
                                        다시 입장하기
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
