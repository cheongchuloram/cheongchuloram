import React, { useState } from "react";
import "./Login.css";

export default function Login({ onLoginSuccess }) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!username.trim() || !password.trim()) {
            setError("아이디와 비밀번호를 모두 입력해주세요.");
            return;
        }

        setError("");
        setIsLoading(true);

        try {
            // 💡 추후 백엔드 로그인 API(/api/auth/login 등)가 생기면 이 부분을 fetch로 연동합니다.
            // 지금은 테스트를 위해 로그인이 성공했다고 가정하고 진행합니다.

            console.log("로그인 시도:", { username });

            // 로컬 스토리지에 로그인 정보 저장 (로그인 유지용)
            localStorage.setItem("user", JSON.stringify({ username }));

            // 부모 컴포넌트(App.jsx)로 로그인 성공 전달
            if (onLoginSuccess) {
                onLoginSuccess({ username });
            }
        } catch (err) {
            setError("로그인에 실패했습니다. 아이디와 비밀번호를 확인해주세요.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="login-wrapper">
            <div className="login-card">
                <div className="login-header">
                    <span className="login-logo-icon">🗺️</span>
                    <h2>청출어람 로그인</h2>
                    <p>공평한 만남의 장소를 찾아보세요</p>
                </div>

                <form onSubmit={handleSubmit} className="login-form">
                    <div className="input-group">
                        <label htmlFor="username">아이디</label>
                        <input
                            type="text"
                            id="username"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="아이디를 입력하세요"
                            disabled={isLoading}
                        />
                    </div>

                    <div className="input-group">
                        <label htmlFor="password">비밀번호</label>
                        <input
                            type="password"
                            id="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="비밀번호를 입력하세요"
                            disabled={isLoading}
                        />
                    </div>

                    {error && <p className="login-error-msg">{error}</p>}

                    <button type="submit" className="btn-login" disabled={isLoading}>
                        {isLoading ? "로그인 중..." : "로그인"}
                    </button>
                </form>
            </div>
        </div>
    );
}