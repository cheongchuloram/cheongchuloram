import { useEffect, useState } from "react";
import {
    getEmailVError,
    getPasswordVError,
    validateImageFile
} from "../utils/validation";
import SignupTerms from "./SignupTerms";
import "./Signup.css";
import LocationModal from "./LocationModal";
import { validateSeoulLocation } from "../utils/seoulRange";

const DEFAULT_AVATARS = ["👤", "🐱", "🐶", "🐰", "🐻", "🐼", "🦊"];

export default function Signup({ onBackToLogin }) {
    const [step, setStep] = useState(1);
    const [showProfileModal, setShowProfileModal] = useState(false);

    const [name, setName] = useState("");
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
    const [showLocationModal, setShowLocationModal] = useState(false);
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        return () => {
            if (imagePreview) URL.revokeObjectURL(imagePreview);
        };
    }, [imagePreview]);

    const [activeTerms, setActiveTerms] = useState(null);


    const handleImageUpload = async (e) => {
        const file = e.target.files?.[0];

        // 같은 파일을 다시 선택해도 onChange 실행
        e.target.value = "";

        if (!file) return;

        try {
            const error = await validateImageFile(file);

            if (error) {
                setMessage(error);
                return;
            }

            // 기존 미리보기 이미지 정리
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
            setShowProfileModal(false);
            setMessage("");

        } catch (error) {
            console.error("프로필 사진 검증 오류:", error);
            setMessage("프로필 사진을 확인하는 중 오류가 발생했습니다.");
        }
    };


    const selectAvatar = (item) => {
        setAvatar(item);
        setImagePreview(null);
        setImageFile(null);
        setShowProfileModal(false);
    };


    const validateProfile = () => {
        // 이름 검사
        if (!name.trim()) {
            return "이름을 입력해주세요.";
        }

        if (name.trim().length > 50) {
            return "이름은 50자 이하로 입력해주세요.";
        }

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
    const handleLocationConfirm = async (location) => {
        const { lat, lng, address } = location;

        try {
            const check = await validateSeoulLocation({ lat, lng });

            if (!check.ok) {
                setMessage(check.message || "서울특별시 내 위치를 선택해주세요.");
                return;
            }

            setCoords({
                latitude: lat,
                longitude: lng
            });

            setAddress(address || `${lat.toFixed(6)}, ${lng.toFixed(6)}`);

            setMessage("위치가 정상적으로 선택되었습니다.");
            setShowLocationModal(false);

        } catch (error) {
            console.error("위치 검증 오류:", error);
            setMessage("위치 검증 중 오류가 발생했습니다.");
        }
    };


    const handleComplete = async () => {
        // 회원가입 정보 최종 검증
        const validationError = validateProfile();

        if (validationError) {
            setMessage(validationError);
            return;
        }

        // 기본 위치 검증
        if (!address.trim() || !coords) {
            setMessage("기본 위치를 먼저 설정해주세요.");
            return;
        }

        if (loading) return;

        setLoading(true);
        setMessage("");

        try {
            const API_URL =
                (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

            const response = await fetch(`${API_URL}/api/auth/signup`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    email: email.trim(),
                    password: password,
                    name: name.trim(),
                    nickname: nickname.trim(),
                }),
            });

            if (!response.ok) {
                if (response.status === 400) {
                    throw new Error("이메일 또는 비밀번호 형식을 확인해주세요.");
                }

                if (response.status === 429) {
                    throw new Error("회원가입 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.");
                }

                throw new Error("회원가입 요청에 실패했습니다.");
            }

            const result = await response.json();

            setMessage(
                result.message ||
                "회원가입 요청이 접수되었습니다. 이메일 인증을 확인해주세요."
            );

            // 회원가입 요청 성공 후 안내
            window.alert(
                "회원가입 요청이 접수되었습니다.\n" +
                "이메일 인증이 필요한 경우 메일을 확인한 후 로그인해주세요."
            );

            onBackToLogin?.();

        } catch (error) {
            console.error("회원가입 요청 실패:", error.message);
            setMessage(error.message || "회원가입 중 오류가 발생했습니다.");

        } finally {
            setLoading(false);
        }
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
                                onBackToLogin?.();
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
                            <label htmlFor="oj-name">
                                이름 <strong>*</strong>
                            </label>
                            <div className="oj-input-wrap">
                                <span>♙</span>
                                <input
                                    id="oj-name"
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="이름을 입력해주세요"
                                    maxLength={50}
                                    autoComplete="name"
                                    required
                                />
                            </div>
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
                            onClick={() => setShowLocationModal(true)}
                        >
                            ◎ 현재 위치 설정하기
                        </button>

                        <div className="oj-signup-location-picker">
                            {coords && (
                                <div className="oj-selected-location">
                                    <strong>선택된 위치</strong>
                                    <p>{address}</p>
                                </div>
                            )}
                        </div>

                        {message && (
                            <p className="oj-feedback" role="status">{message}</p>
                        )}

                        <button
                            type="button"
                            className="oj-primary-button"
                            onClick={handleComplete}
                            disabled={loading}
                        >
                            {loading ? "회원가입 처리 중..." : "이 위치로 설정 완료하기"}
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

            {/* 회원가입 위치 설정용 카카오맵 모달 */}
            {showLocationModal && (
                <LocationModal
                    onClose={() => setShowLocationModal(false)}
                    onConfirm={handleLocationConfirm}
                />
            )}
        </div>
    );
}
