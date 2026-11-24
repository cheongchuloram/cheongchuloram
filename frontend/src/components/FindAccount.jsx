import { useState } from "react";
import { ArrowLeft, Mail, KeyRound } from "lucide-react";
import "./FindAccount.css";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export default function FindAccount({ onBack }) {
    const [mode, setMode] = useState("password");
    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const changeMode = (nextMode) => {
        setMode(nextMode);
        setMessage("");
        setError("");
    };

    const handleResetRequest = async (event) => {
        event.preventDefault();

        const trimmedEmail = email.trim();

        if (!trimmedEmail) {
            setError("이메일을 입력해주세요.");
            return;
        }

        setLoading(true);
        setError("");
        setMessage("");

        try {
            const response = await fetch(
                `${API_URL}/api/auth/password-reset/request`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        email: trimmedEmail,
                    }),
                }
            );

            if (!response.ok) {
                if (response.status === 429) {
                    throw new Error(
                        "요청이 너무 많습니다. 잠시 후 다시 시도해주세요."
                    );
                }

                throw new Error(
                    `재설정 메일 요청에 실패했습니다. (${response.status})`
                );
            }

            const result = await response.json();

            setMessage(
                result.message ||
                "가입된 이메일이라면 비밀번호 재설정 메일이 발송됩니다."
            );
        } catch (err) {
            setError(
                err.message || "오류가 발생했습니다. 다시 시도해주세요."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-wrapper">
            <div className="login-card find-account-card">
                <header className="find-account-header">
                    <button
                        type="button"
                        className="find-account-back"
                        onClick={onBack}
                        aria-label="로그인 화면으로 돌아가기"
                    >
                        <ArrowLeft size={22} />
                    </button>

                    <h2>아이디 · 비밀번호 찾기</h2>
                </header>

                <div className="find-account-tabs">
                    <button
                        type="button"
                        className={mode === "id" ? "active" : ""}
                        onClick={() => changeMode("id")}
                    >
                        아이디 찾기
                    </button>

                    <button
                        type="button"
                        className={mode === "password" ? "active" : ""}
                        onClick={() => changeMode("password")}
                    >
                        비밀번호 찾기
                    </button>
                </div>

                {mode === "id" ? (
                    <div className="find-account-info">
                        <Mail size={32} color="#4a67e8" />

                        <strong>
                            오작교의 아이디는 이메일 주소입니다.
                        </strong>

                        <p>
                            회원가입할 때 입력한 이메일 주소로
                            로그인해 주세요.
                        </p>
                    </div>
                ) : (
                    <form
                        className="login-form"
                        onSubmit={handleResetRequest}
                    >
                        <div className="find-account-info">
                            <KeyRound size={30} color="#4a67e8" />

                            <p>
                                가입한 이메일로 비밀번호 재설정
                                링크를 보내드립니다.
                            </p>
                        </div>

                        <div className="input-group">
                            <label htmlFor="recovery-email">
                                이메일
                            </label>

                            <input
                                id="recovery-email"
                                type="email"
                                value={email}
                                onChange={(event) =>
                                    setEmail(event.target.value)
                                }
                                placeholder="example@email.com"
                                autoComplete="email"
                                required
                                disabled={loading}
                            />
                        </div>

                        {error && (
                            <p className="find-account-error" role="alert">
                                {error}
                            </p>
                        )}

                        {message && (
                            <p className="find-account-success" role="status">
                                {message}
                            </p>
                        )}

                        <button
                            type="submit"
                            className="login-button"
                            disabled={loading}
                        >
                            {loading
                                ? "요청 중..."
                                : "비밀번호 재설정 메일 보내기"}
                        </button>
                    </form>
                )}

                <button
                    type="button"
                    className="find-account-login-link"
                    onClick={onBack}
                >
                    로그인 화면으로 돌아가기
                </button>
            </div>
        </div>
    );
}