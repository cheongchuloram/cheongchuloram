

import { useEffect, useState } from "react";
import { getEmailVError, getPasswordVError } from "../utils/validation";
import SignupTerms from "./SignupTerms";
import "./Signup.css";

const DEFAULT_AVATARS = ["👤", "🐱", "🐶", "🐰", "🐻", "🐼", "🦊"];

export default function Signup() {
    const [step, setStep] = useState(1);
    const [showProfileModal, setShowProfileModal] = useState(false);

    const [nickname, setNickname] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [passwordConfirm, setPasswordConfirm] = useState("");

    const [terms, setTerms] = useState(false);
    const [privacy, setPrivacy] = useState(false);
    const [marketing, setMarketing] = useState(false);

    const [avatar, setAvatar] = useState("👤");
    const [imagePreview, setImagePreview] = useState(null);
    const [imageFile, setImageFile] = useState(null);
    const [address, setAddress] = useState("");
    const [coords, setCoords] = useState(null);

    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        return () => {
            if (imagePreview) URL.revokeObjectURL(imagePreview);
        };
    }, [imagePreview]);

    const [activeTerms, setActiveTerms] = useState(null);

    const handleImageUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!["image/jpeg", "image/png"].includes(file.type)) {
            setMessage("JPG 또는 PNG 이미지만 사용할 수 있습니다.");
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setMessage("프로필 사진은 5MB 이하여야 합니다.");
            return;
        }

        setImageFile(file);
        setImagePreview(URL.createObjectURL(file));
        setShowProfileModal(false);
        setMessage("");
    };

    const selectAvatar = (item) => {
        setAvatar(item);
        setImagePreview(null);
        setImageFile(null);
        setShowProfileModal(false);
    };


    const validateProfile = () => {
        // 닉네임 검사
        if (!nickname.trim()) {
            return "닉네임을 입력해주세요.";
        }

        // 이메일 검사
        const emailError = getEmailVError(email);
        if (emailError) {
            return emailError;
        }

        // 비밀번호 검사
        const passwordError = getPasswordVError(password);
        if (passwordError) {
            return passwordError;
        }

        // 비밀번호 확인
        if (password !== passwordConfirm) {
            return "비밀번호가 일치하지 않습니다.";
        }

        // 필수 약관 확인
        if (!terms || !privacy) {
            return "필수 약관에 모두 동의해주세요.";
        }

        return "";
    };


    const handleNext = (e) => {
        e.preventDefault();

        const error = validateProfile();
        if (error) {
            setMessage(error);
            return;
        }

        setMessage("");
        setStep(2);
    };

    const handleCurrentLocation = () => {
        if (!navigator.geolocation) {
            setMessage("이 브라우저는 위치 기능을 지원하지 않습니다.");
            return;
        }

        setLoading(true);
        setMessage("");

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const latitude = position.coords.latitude;
                const longitude = position.coords.longitude;

                setCoords({ latitude, longitude });
                setAddress(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
                setMessage("현재 위치 좌표를 가져왔습니다.");
                setLoading(false);
            },
            () => {
                setMessage("현재 위치를 가져오지 못했습니다. 위치 권한을 확인해주세요.");
                setLoading(false);
            },
            { timeout: 5000, enableHighAccuracy: true }
        );
    };

    const handleComplete = () => {
        if (!address.trim()) {
            setMessage("기본 위치를 입력하거나 현재 위치를 가져와주세요.");
            return;
        }

        if (!coords) {
            setMessage("주소를 좌표로 변환하는 카카오맵 API 연동이 필요합니다.");
            return;
        }

        // 실제 API 연결 시 이 데이터를 백엔드에 전송해야 합니다.
        // imageFile은 JSON이 아닌 FormData 또는 별도 업로드 API로 처리합니다.
        const signupData = {
            nickname: nickname.trim(),
            email: email.trim(),
            password,
            defaultAddress: address,
            defaultLatitude: coords.latitude,
            defaultLongitude: coords.longitude,
            termsAgreed: terms,
            privacyAgreed: privacy,
            marketingAgreed: marketing,
            avatar,
        };

        // API 미연동 상태이므로 데이터 저장이나 가입 성공으로 처리하지 않습니다.
        console.log("회원가입 UI 검증 완료", {
            ...signupData,
            password: "[REDACTED]",
            imageSelected: Boolean(imageFile),
        });

        setMessage("입력 검증 완료! 실제 회원가입을 위해 백엔드 API 연동이 필요합니다.");
    };

    const Avatar = ({ size = "large" }) => (
        <div className={`oj-avatar oj-avatar--${size}`}>
            {imagePreview ? (
                <img src={imagePreview} alt="선택한 프로필" />
            ) : (
                <span>{avatar}</span>
            )}
        </div>
    );

    return (
        <div className="oj-signup-page">
            <div className="oj-signup-panel">
                <header className="oj-signup-header">
                    <button
                        type="button"
                        className="oj-back"
                        onClick={() => {
                            if (step === 2) {
                                setStep(1);
                                setMessage("");
                            } else {
                                setMessage("로그인 화면 연결이 필요합니다.");
                            }
                        }}
                        aria-label="뒤로 가기"
                    >
                        ‹
                    </button>

                    <h1>{step === 1 ? "회원가입" : "위치 설정"}</h1>
                    <p className={step === 2 ? "oj-location-subtitle" : ""}>
                        {step === 1
                            ? "프로필을 입력해주세요"
                            : "내 기본 위치를 선택해주세요"}
                    </p>
                </header>

                {step === 1 ? (
                    <form onSubmit={handleNext}>
                        <div className="oj-avatar-section">
                            <button
                                type="button"
                                className="oj-avatar-button"
                                onClick={() => setShowProfileModal(true)}
                                aria-label="프로필 사진 선택"
                            >
                                <Avatar />
                                <span className="oj-avatar-edit">+</span>
                            </button>
                        </div>

                        <div className="oj-field">
                            <label htmlFor="oj-nickname">
                                닉네임 <strong>*</strong>
                            </label>
                            <div className="oj-input-wrap">
                                <span>♙</span>
                                <input
                                    id="oj-nickname"
                                    value={nickname}
                                    onChange={(e) => setNickname(e.target.value)}
                                    placeholder="username"
                                    autoComplete="nickname"
                                />
                            </div>
                        </div>

                        <div className="oj-field">
                            <label htmlFor="oj-email">
                                이메일 <strong>*</strong>
                            </label>
                            <div className="oj-input-wrap">
                                <span>✉</span>
                                <input
                                    id="oj-email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="example@email.com"
                                    autoComplete="email"
                                />
                            </div>
                        </div>

                        <div className="oj-field">
                            <label htmlFor="oj-password">
                                비밀번호 <strong>*</strong>
                            </label>
                            <div className="oj-input-wrap">
                                <span>♙</span>
                                <input
                                    id="oj-password"
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="8~20자 / 문자·숫자·특수문자 중 2종류"
                                    autoComplete="new-password"
                                />
                            </div>
                        </div>

                        <div className="oj-field">
                            <label htmlFor="oj-confirm">
                                비밀번호 확인 <strong>*</strong>
                            </label>
                            <div className="oj-input-wrap">
                                <span>♙</span>
                                <input
                                    id="oj-confirm"
                                    type="password"
                                    value={passwordConfirm}
                                    onChange={(e) => setPasswordConfirm(e.target.value)}
                                    placeholder="비밀번호를 다시 입력하세요"
                                    autoComplete="new-password"
                                />
                            </div>
                        </div>


                        <div className="oj-agreements">
                            <div className="oj-agreement-row">
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={terms}
                                        onChange={(e) => setTerms(e.target.checked)}
                                    />
                                    [필수] 서비스 이용약관 동의
                                </label>
                                <button
                                    type="button"
                                    className="oj-terms-view"
                                    onClick={() => setActiveTerms("service")}
                                >
                                    내용 보기
                                </button>
                            </div>

                            <div className="oj-agreement-row">
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={privacy}
                                        onChange={(e) => setPrivacy(e.target.checked)}
                                    />
                                    [필수] 개인정보 수집 및 이용 동의
                                </label>
                                <button
                                    type="button"
                                    className="oj-terms-view"
                                    onClick={() => setActiveTerms("privacy")}
                                >
                                    내용 보기
                                </button>
                            </div>

                            <div className="oj-agreement-row">
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={marketing}
                                        onChange={(e) => setMarketing(e.target.checked)}
                                    />
                                    [선택] 마케팅 정보 수신 동의
                                </label>
                                <button
                                    type="button"
                                    className="oj-terms-view"
                                    onClick={() => setActiveTerms("marketing")}
                                >
                                    내용 보기
                                </button>
                            </div>
                        </div>


                        {message && (
                            <p className="oj-feedback" role="status">{message}</p>
                        )}

                        <button className="oj-primary-button" type="submit">
                            시작하기
                        </button>
                    </form>
                ) : (
                    <div className="oj-location-step">
                        <div className="oj-input-wrap oj-location-search">
                            <span>⌕</span>
                            <input
                                value={address}
                                onChange={(e) => {
                                    setAddress(e.target.value);
                                    setCoords(null);
                                }}
                                placeholder="내 위치 찾기..."
                            />
                        </div>

                        <button
                            type="button"
                            className="oj-secondary-button"
                            onClick={handleCurrentLocation}
                            disabled={loading}
                        >
                            {loading ? "위치 확인 중..." : "◎ 현재 위치 가져오기"}
                        </button>

                        <div className="oj-map-placeholder">
                            <div className="oj-map-grid" />
                            <span className="oj-map-pin">📍</span>
                            <p>
                                지도 미리보기
                                <small>카카오맵 컴포넌트 연동 예정</small>
                            </p>
                        </div>

                        {message && (
                            <p className="oj-feedback" role="status">{message}</p>
                        )}

                        <button
                            type="button"
                            className="oj-primary-button"
                            onClick={handleComplete}
                        >
                            이 위치로 설정 완료하기
                        </button>
                    </div>
                )}
            </div>

            {showProfileModal && (
                <div
                    className="oj-modal-backdrop"
                    onClick={() => setShowProfileModal(false)}
                >
                    <div
                        className="oj-profile-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="프로필 사진 편집"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="oj-modal-header">
                            <h2>프로필 사진 편집</h2>
                            <button
                                type="button"
                                onClick={() => setShowProfileModal(false)}
                                aria-label="닫기"
                            >
                                ×
                            </button>
                        </div>

                        <div className="oj-modal-content">
                            <Avatar size="preview" />
                            <div className="oj-avatar-options">
                                <label className="oj-avatar-option oj-upload">
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png"
                                        onChange={handleImageUpload}
                                        hidden
                                    />
                                    ＋
                                </label>
                                {DEFAULT_AVATARS.map((item, index) => (
                                    <button
                                        type="button"
                                        key={index}
                                        className="oj-avatar-option"
                                        onClick={() => selectAvatar(item)}
                                        aria-label={`기본 프로필 ${index + 1}`}
                                    >
                                        {item}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {activeTerms && (
                <SignupTerms
                    type={activeTerms}
                    onClose={() => setActiveTerms(null)}
                />
            )}
        </div>
    );
}
