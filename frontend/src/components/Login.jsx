import { useState } from "react";
import "./Login.css"

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export default function Login({ onLoginSuccess, onSignup, onFindAccount, }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!email.trim() || !password) {
            setError("이메일과 비밀번호를 모두 입력해주세요.");
            return;
        }

        setError("");
        setIsLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    email: email.trim(),
                    password,
                }),
            });

            if (!response.ok) {
                if (response.status === 400) {
                    throw new Error("이메일 형식을 확인해주세요.");
                }
                if (response.status === 401) {
                    throw new Error("이메일 또는 비밀번호가 올바르지 않습니다.");
                }
                if (response.status === 429) {
                    throw new Error("로그인 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.");
                }
                throw new Error("로그인 요청을 처리하지 못했습니다.");
            }

            const data = await response.json();

            if (!data.access_token) {
                throw new Error("로그인 토큰을 받지 못했습니다.");
            }

            // 토큰을 콘솔이나 localStorage에 저장하지 않음
            onLoginSuccess?.({
                email: email.trim(),
                accessToken: data.access_token,
                expiresIn: data.expires_in,
            });

        } catch (err) {
            setError(err.message || "로그인 중 오류가 발생했습니다.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="login-wrapper">
            <div className="login-card">
                <div className="login-header">
                    <span className="login-logo-icon">🗺</span>
                    <h2>오작교</h2>
                    <p>공평한 만남의 장소를 찾아보세요</p>
                </div>

                <form onSubmit={handleSubmit} className="login-form">
                    <div className="input-group">
                        <label htmlFor="login-email">이메일</label>
                        <input
                            type="email"
                            id="login-email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="이메일을 입력하세요"
                            autoComplete="email"
                            disabled={isLoading}
                            required
                        />
                    </div>

                    <div className="input-group">
                        <label htmlFor="login-password">비밀번호</label>
                        <input
                            type="password"
                            id="login-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="비밀번호를 입력하세요"
                            autoComplete="current-password"
                            disabled={isLoading}
                            required
                        />
                    </div>
                    <div className="login-recovery-link">
                        <button
                            type="button"
                            onClick={onFindAccount}
                            disabled={isLoading}
                        >
                            아이디 · 비밀번호 찾기
                        </button>
                    </div>
                    {error && (
                        <p
                            role="alert"
                            style={{
                                color: "#dc2626",
                                fontSize: "13px",
                                marginTop: "12px",
                            }}
                        >
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="login-button"
                        disabled={isLoading}
                    >
                        {isLoading ? "로그인 중..." : "로그인"}
                    </button>
                </form>
                <div className="login-signup-link">
                    <p>아직 계정이 없으신가요?</p>

                    <button
                        type="button"
                        onClick={onSignup}
                        className="login-signup-button"
                    >
                        회원가입
                    </button>
                </div>
            </div>
        </div>
    );
}