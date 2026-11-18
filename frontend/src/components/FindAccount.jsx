import { useEffect, useState } from "react";
import { getEmailVError, getPasswordVError } from "../utils/validation";
import { sendOtp, verifyOtp, resetPassword } from "../api/accountApi";
import "./FindAccount.css";

const OTP_EXPIRE_SECONDS = 300; // 5분
const RESEND_COOLDOWN_SECONDS = 60;

const formatTime = (sec) =>
    `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

const MailIcon = () => (
    <svg className="fa-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
        <path d="M3 7l9 6.5L21 7" />
    </svg>
);

const LockIcon = () => (
    <svg className="fa-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
        <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </svg>
);

export default function FindAccount({ onBackToLogin }) {
    const [tab, setTab] = useState("id"); // "id" | "pw"
    const [phase, setPhase] = useState("form"); // "form" | "result" | "reset" | "done"

    const [email, setEmail] = useState("");
    const [code, setCode] = useState("");
    const [sent, setSent] = useState(false);
    const [verified, setVerified] = useState(false);

    const [maskedEmail, setMaskedEmail] = useState("");
    const [resetToken, setResetToken] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [newPasswordConfirm, setNewPasswordConfirm] = useState("");

    const [expiresIn, setExpiresIn] = useState(0);
    const [cooldown, setCooldown] = useState(0);

    const [message, setMessage] = useState("");
    const [isSuccess, setIsSuccess] = useState(false);
    const [loading, setLoading] = useState(false);

    const purpose = tab === "id" ? "FIND_ID" : "RESET_PASSWORD";

    // 1초마다 유효시간/재발송 대기시간 감소
    useEffect(() => {
        if (expiresIn <= 0 && cooldown <= 0) return;
        const timer = setInterval(() => {
            setExpiresIn((v) => Math.max(0, v - 1));
            setCooldown((v) => Math.max(0, v - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [expiresIn > 0, cooldown > 0]); // eslint-disable-line react-hooks/exhaustive-deps

    const showError = (text) => {
        setIsSuccess(false);
        setMessage(text);
    };

    const showSuccess = (text) => {
        setIsSuccess(true);
        setMessage(text);
    };

    const resetAll = (nextTab) => {
        setTab(nextTab);
        setPhase("form");
        setEmail("");
        setCode("");
        setSent(false);
        setVerified(false);
        setMaskedEmail("");
        setResetToken("");
        setNewPassword("");
        setNewPasswordConfirm("");
        setExpiresIn(0);
        setCooldown(0);
        setMessage("");
    };

    const handleEmailChange = (e) => {
        setEmail(e.target.value);
        // 이메일을 바꾸면 인증 상태 초기화
        if (sent || verified) {
            setSent(false);
            setVerified(false);
            setCode("");
            setExpiresIn(0);
            setCooldown(0);
            setMessage("");
        }
    };

    const handleSend = async () => {
        const emailError = getEmailVError(email);
        if (emailError) {
            showError(emailError);
            return;
        }

        setLoading(true);
        setMessage("");
        try {
            const data = await sendOtp(email, purpose);
            setSent(true);
            setVerified(false);
            setCode("");
            setExpiresIn(OTP_EXPIRE_SECONDS);
            setCooldown(RESEND_COOLDOWN_SECONDS);
            showSuccess(data.message);
        } catch (err) {
            showError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleVerify = async () => {
        if (!sent) {
            showError("먼저 인증번호를 발송해주세요.");
            return;
        }
        if (!/^\d{6}$/.test(code)) {
            showError("인증번호 6자리를 입력해주세요.");
            return;
        }
        if (expiresIn <= 0) {
            showError("인증 시간이 만료되었습니다. 인증번호를 다시 받아주세요.");
            return;
        }

        setLoading(true);
        setMessage("");
        try {
            const data = await verifyOtp(email, code, purpose);
            if (tab === "id") {
                setMaskedEmail(data.maskedEmail);
            } else {
                setResetToken(data.resetToken);
            }
            setVerified(true);
            setExpiresIn(0);
            setCooldown(0);
            showSuccess("이메일 인증이 완료되었습니다.");
        } catch (err) {
            showError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleReset = async () => {
        const pwError = getPasswordVError(newPassword);
        if (pwError) {
            showError(pwError);
            return;
        }
        if (newPassword !== newPasswordConfirm) {
            showError("비밀번호가 일치하지 않습니다.");
            return;
        }

        setLoading(true);
        setMessage("");
        try {
            const data = await resetPassword(resetToken, newPassword);
            setResetToken("");
            setPhase("done");
            showSuccess(data.message);
        } catch (err) {
            showError(err.message);
        } finally {
            setLoading(false);
        }
    };

    // 하단 큰 버튼
    const handleMainButton = () => {
        if (phase === "form") {
            if (!verified) {
                showError("이메일 인증을 완료해주세요.");
                return;
            }
            setMessage("");
            setPhase(tab === "id" ? "result" : "reset");
            return;
        }
        if (phase === "reset") {
            handleReset();
            return;
        }
        onBackToLogin?.();
    };

    const mainButtonLabel = () => {
        if (phase === "form") return tab === "id" ? "아이디 찾기" : "비밀번호 찾기";
        if (phase === "reset") return loading ? "변경 중..." : "비밀번호 변경";
        return "로그인하러 가기";
    };

    return (
        <div className="fa-page">
            <div className="fa-panel">
                <header className="fa-header">
                    <h1>청출어람</h1>
                    <p>각자의 거리에서, 하나의 만남으로</p>
                </header>

                <div className="fa-tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "id"}
                        className={`fa-tab ${tab === "id" ? "fa-tab--active" : ""}`}
                        onClick={() => resetAll("id")}
                    >
                        아이디 찾기
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "pw"}
                        className={`fa-tab ${tab === "pw" ? "fa-tab--active" : ""}`}
                        onClick={() => resetAll("pw")}
                    >
                        비밀번호 찾기
                    </button>
                </div>

                <div className="fa-body">
                    {/* 이메일 + 인증번호 (시안과 동일) */}
                    {phase === "form" && (
                        <>
                            <div className="fa-field">
                                <label htmlFor="fa-email">이메일 입력</label>
                                <div className="fa-input-wrap">
                                    <MailIcon />
                                    <input
                                        id="fa-email"
                                        type="email"
                                        value={email}
                                        onChange={handleEmailChange}
                                        placeholder="example@email.com"
                                        autoComplete="email"
                                        disabled={verified}
                                    />
                                    <button
                                        type="button"
                                        className="fa-inline-btn"
                                        onClick={handleSend}
                                        disabled={loading || cooldown > 0 || verified}
                                    >
                                        {cooldown > 0
                                            ? `재발송 (${cooldown})`
                                            : sent
                                                ? "재발송"
                                                : "인증번호 발송"}
                                    </button>
                                </div>
                            </div>

                            <div className="fa-field">
                                <label htmlFor="fa-otp">인증번호 입력</label>
                                <div className="fa-input-wrap">
                                    <LockIcon />
                                    <input
                                        id="fa-otp"
                                        inputMode="numeric"
                                        maxLength={6}
                                        value={code}
                                        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                                        placeholder="인증번호 6자리"
                                        autoComplete="one-time-code"
                                        disabled={verified}
                                    />
                                    {sent && !verified && (
                                        <span className="fa-timer">{formatTime(expiresIn)}</span>
                                    )}
                                    {verified ? (
                                        <span className="fa-verified">완료</span>
                                    ) : (
                                        <button
                                            type="button"
                                            className="fa-inline-btn"
                                            onClick={handleVerify}
                                            disabled={loading}
                                        >
                                            확인
                                        </button>
                                    )}
                                </div>
                            </div>
                        </>
                    )}

                    {/* 아이디 찾기 결과 */}
                    {phase === "result" && (
                        <div className="fa-field">
                            <p className="fa-result-label">가입된 아이디(이메일)입니다.</p>
                            <div className="fa-result-box">{maskedEmail}</div>
                        </div>
                    )}

                    {/* 새 비밀번호 설정 */}
                    {phase === "reset" && (
                        <>
                            <div className="fa-field">
                                <label htmlFor="fa-new-pw">새 비밀번호 입력</label>
                                <div className="fa-input-wrap">
                                    <LockIcon />
                                    <input
                                        id="fa-new-pw"
                                        type="password"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="8~20자 / 문자·숫자·특수문자 중 2종류"
                                        autoComplete="new-password"
                                    />
                                </div>
                            </div>

                            <div className="fa-field">
                                <label htmlFor="fa-new-pw-confirm">새 비밀번호 확인</label>
                                <div className="fa-input-wrap">
                                    <LockIcon />
                                    <input
                                        id="fa-new-pw-confirm"
                                        type="password"
                                        value={newPasswordConfirm}
                                        onChange={(e) => setNewPasswordConfirm(e.target.value)}
                                        placeholder="비밀번호를 다시 입력하세요"
                                        autoComplete="new-password"
                                    />
                                </div>
                            </div>
                        </>
                    )}

                    {message && (
                        <p
                            className={`fa-message ${isSuccess ? "fa-message--success" : ""}`}
                            role="status"
                        >
                            {message}
                        </p>
                    )}

                    <button
                        type="button"
                        className="fa-primary-btn"
                        onClick={handleMainButton}
                        disabled={loading}
                    >
                        {mainButtonLabel()}
                    </button>
                </div>
            </div>
        </div>
    );
}