import { useEffect, useState } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import "./Login.css";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export default function ResetPassword({ onBack, onSuccess }) {
    const [recoveryToken] = useState(() => {
        const hash = new URLSearchParams(window.location.hash.slice(1));

        if (hash.get("type") !== "recovery") {
            return null;
        }

        return hash.get("access_token");
    });

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    // 주소창에서 민감한 인증 정보 제거
    useEffect(() => {
        if (window.location.hash) {
            window.history.replaceState(
                null,
                "",
                window.location.pathname + window.location.search
            );
        }
    }, []);

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!recoveryToken) {
            setError("유효한 비밀번호 재설정 인증 정보가 없습니다. 재설정 메일을 다시 요청해주세요.");
            return;
        }

        if (password.length < 8) {
            setError("비밀번호는 8자 이상 입력해주세요.");
            return;
        }

        if (password !== confirmPassword) {
            setError("비밀번호가 일치하지 않습니다.");
            return;
        }

        setLoading(true);
        setError("");
        setMessage("");

        try {
            const response = await fetch(
                `${API_URL}/api/auth/password-reset/confirm`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        recoveryToken,
                        newPassword: password,
                    }),
                }
            );

            if (!response.ok) {
                if (response.status === 401) {
                    throw new Error(
                        "인증이 만료되었거나 유효하지 않습니다. 재설정 메일을 다시 요청해주세요."
                    );
                }

                throw new Error(
                    `비밀번호 변경에 실패했습니다. (${response.status})`
                );
            }

            setMessage("비밀번호가 변경되었습니다.");

            setTimeout(() => {
                onSuccess?.();
            }, 1000);
        } catch (err) {
            setError(err.message || "비밀번호 변경 중 오류가 발생했습니다.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-wrapper">
            <div className="login-card">
                <header className="login-header">
                    <span className="login-logo-icon">
                        <LockKeyhole size={34} />
                    </span>

                    <h2>새 비밀번호 설정</h2>
                    <p>사용할 새 비밀번호를 입력해주세요.</p>
                </header>

                <form className="login-form" onSubmit={handleSubmit}>
                    <div className="input-group">
                        <label htmlFor="reset-password">
                            새 비밀번호
                        </label>

                        <input
                            id="reset-password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="8자 이상 입력"
                            autoComplete="new-password"
                            required
                            disabled={loading}
                        />
                    </div>

                    <div className="input-group">
                        <label htmlFor="reset-password-confirm">
                            새 비밀번호 확인
                        </label>

                        <input
                            id="reset-password-confirm"
                            type="password"
                            value={confirmPassword}
                            onChange={(e) =>
                                setConfirmPassword(e.target.value)
                            }
                            placeholder="비밀번호를 다시 입력하세요"
                            autoComplete="new-password"
                            required
                            disabled={loading}
                        />
                    </div>

                    {!recoveryToken && (
                        <p className="login-error-msg">
                            재설정 인증 정보가 없습니다.
                            이메일에서 새 재설정 링크를 열어주세요.
                        </p>
                    )}

                    {error && (
                        <p className="login-error-msg" role="alert">
                            {error}
                        </p>
                    )}

                    {message && (
                        <p role="status" style={{ color: "#15803d" }}>
                            {message}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="login-button"
                        disabled={loading || !recoveryToken}
                    >
                        {loading ? "변경 중..." : "비밀번호 변경하기"}
                    </button>
                </form>

                <button
                    type="button"
                    className="find-account-login-link"
                    onClick={onBack}
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        margin: "24px auto 0",
                        background: "transparent",
                        border: "none",
                        color: "#4a67e8",
                        cursor: "pointer",
                    }}
                >
                    <ArrowLeft size={16} />
                    로그인 화면으로 돌아가기
                </button>
            </div>
        </div>
    );
}
