import { useCallback, useEffect, useRef, useState } from "react";
import {
  searchPlacesByKeyword,
  getAddressFromCoords,
  loadKakaoMaps,
} from "../services/kakaoMapService";
import {
  getMyProfile,
  updateMyProfile,
  getMyServerProfile,
  updateMyServerProfile,
} from "../services/profileService";
import { uploadProfileImage, saveProfileAvatar, DEFAULT_AVATARS } from "../services/profileImageService";
import "./MyPage.css";

// 지도 처음 위치 (저장되는 값 아님)
const MAP_CENTER = { lat: 37.566826, lng: 126.978656 };
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";

const photoButtonStyle = {
  display: "inline-flex", alignItems: "center", justifyContent: "center",
  minHeight: 40, padding: "9px 16px", border: "none",
  borderRadius: 8, background: "#4f46e5", color: "#fff",
  fontSize: 14, fontWeight: 600, lineHeight: 1.3,
  boxSizing: "border-box", fontFamily: "inherit",
};

async function fetchAuthenticatedEmail(accessToken) {
  if (!SUPABASE_URL || !SUPABASE_KEY || !accessToken) return "";
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw new Error(`로그인 이메일 조회 실패 (${response.status})`);
  const user = await response.json();
  return user.email || "";
}

// 비공개 버킷이라 토큰 붙여서 요청
async function fetchOwnProfileImage(path, userId, accessToken) {
  if (!path || !userId || !accessToken || !SUPABASE_URL || !SUPABASE_KEY) return null;
  if (!path.startsWith(`${userId}/`)) return null;
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(
      `${SUPABASE_URL}/storage/v1/object/authenticated/profile-images/${encodedPath}`,
      { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${accessToken}` } }
  );
  if (!response.ok) throw new Error(`프로필 사진 조회 실패 (${response.status})`);
  return URL.createObjectURL(await response.blob());
}

function placeMarker(kakao, map, markerRef, lat, lng) {
  if (!kakao || !map) return;
  const position = new kakao.maps.LatLng(lat, lng);
  if (markerRef.current) markerRef.current.setMap(null);
  markerRef.current = new kakao.maps.Marker({ position, map });
  map.setCenter(position);
}

const IconPerson = ({ size = 16 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
    </svg>
);

const IconMail = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </svg>
);

const IconLock = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
);

const IconSearch = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
);

export default function MyPage({ onBack, accessToken, loginEmail = "" }) {
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [defaultAddress, setDefaultAddress] = useState(null);
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);
  const [savedAvatar, setSavedAvatar] = useState(null);
  const [selectedAvatar, setSelectedAvatar] = useState(null);
  const [profileImageUrl, setProfileImageUrl] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageMessage, setImageMessage] = useState("");
  const [imageError, setImageError] = useState("");

  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const kakaoRef = useRef(null);
  const markerRef = useRef(null);
  const imageUrlRef = useRef(null);
  const imageInputRef = useRef(null);

  const changeImageUrl = useCallback((url) => {
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    imageUrlRef.current = url;
    setProfileImageUrl(url);
  }, []);

  // 페이지가 닫힐 때 임시 이미지 URL 정리
  useEffect(() => () => {
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
  }, []);

  const handleSelectImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageError("");
    setImageMessage("");
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setImageError("JPG 또는 PNG 사진만 선택할 수 있습니다.");
      event.target.value = "";
      return;
    }
    if (file.size === 0 || file.size > 2 * 1024 * 1024) {
      setImageError("사진은 2MB 이하의 파일이어야 합니다.");
      event.target.value = "";
      return;
    }
    setSelectedAvatar(null);
    setSelectedImage(file);
    changeImageUrl(URL.createObjectURL(file));
  };

  const handleUploadImage = async () => {
    if (!selectedImage || uploadingImage) return;
    setUploadingImage(true);
    setImageMessage("");
    setImageError("");
    try {
      await uploadProfileImage(selectedImage, accessToken);
      setSavedAvatar(null);
      setSelectedAvatar(null);
      setSelectedImage(null);
      if (imageInputRef.current) imageInputRef.current.value = "";
      setImageMessage("프로필 사진이 저장되었습니다.");
    } catch (err) {
      setImageError(err.message || "사진 업로드에 실패했습니다.");
    } finally {
      setUploadingImage(false);
    }
  };

  // 사진 업로드 또는 기본 아바타 선택
  const handleSelectAvatar = (emoji) => {
    if (uploadingImage) return;
    setImageError("");
    setImageMessage("");
    setSelectedImage(null);
    if (imageInputRef.current) imageInputRef.current.value = "";
    changeImageUrl(null);
    setSelectedAvatar(emoji);
  };

  const handleSaveAvatar = async () => {
    if (!selectedAvatar || uploadingImage) return;
    setUploadingImage(true);
    setImageError("");
    setImageMessage("");
    try {
      const result = await saveProfileAvatar(selectedAvatar, accessToken);
      const persistedAvatar = result.profileImagePath?.startsWith("avatar:")
          ? result.profileImagePath.slice("avatar:".length)
          : selectedAvatar;
      setSavedAvatar(persistedAvatar);
      setSelectedAvatar(null);
      changeImageUrl(null);
      setImageMessage("아바타가 저장되었습니다.");
    } catch (err) {
      setImageError(err.message || "아바타 저장에 실패했습니다.");
    } finally {
      setUploadingImage(false);
    }
  };

  // 지도 클릭한 위치를 기본 주소로
  const handlePick = useCallback(async (lat, lng) => {
    setError("");
    setMessage("");
    let address;
    try {
      address = await getAddressFromCoords(lat, lng);
    } catch {
      address = "선택한 위치";
    }
    setDefaultAddress({ address, lat, lng });
  }, []);

  // 기본 주소, 회원정보 불러오기
  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      try {
        // 기본 주소
        const localProfile = await getMyProfile();

        if (cancelled) return;

        setProfile(localProfile);
        setDefaultAddress(localProfile.defaultAddress);

        // 로그인 성공 시 검증된 세션 이메일을 우선 표시한다.
        // Supabase Auth 조회가 가능하면 최신 이메일로 갱신한다.
        // 조회에 실패해도 가짜 기본값(test@example.com)이나 빈 칸으로 덮어쓰지 않는다.
        setEmail(loginEmail);
        setEmailError("");
        try {
          const accountEmail = await fetchAuthenticatedEmail(accessToken);
          if (!cancelled && accountEmail) {
            setEmail(accountEmail);
          }
        } catch (authErr) {
          if (!cancelled && !loginEmail) {
            setEmailError(authErr.message || "이메일을 불러오지 못했습니다.");
          }
        }

        // 이름, 닉네임 조회
        const serverProfile = await getMyServerProfile(accessToken);

        if (cancelled) return;

        setName(serverProfile.name || "");
        setNickname(serverProfile.nickname || "");
        if (serverProfile.profileImagePath?.startsWith("avatar:")) {
          const emoji = serverProfile.profileImagePath.slice("avatar:".length);
          if (DEFAULT_AVATARS.includes(emoji)) {
            setSavedAvatar(emoji);
            changeImageUrl(null);
          }
        } else if (serverProfile.profileImagePath) {
          setSavedAvatar(null);
          try {
            const imageUrl = await fetchOwnProfileImage(
                serverProfile.profileImagePath, serverProfile.userId, accessToken
            );
            if (cancelled) {
              if (imageUrl) URL.revokeObjectURL(imageUrl);
            } else if (imageUrl) {
              changeImageUrl(imageUrl);
            }
          } catch (imageErr) {
            if (!cancelled) setImageError(imageErr.message || "사진을 불러올 수 없습니다.");
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "회원정보를 불러오지 못했습니다.");
        }
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [accessToken, changeImageUrl, loginEmail]);

  // 지도 초기화 (프로필 불러온 뒤 한 번)
  useEffect(() => {
    if (!profile || mapRef.current) return;
    let cancelled = false;

    (async () => {
      try {
        const kakao = await loadKakaoMaps();
        if (cancelled || !mapElRef.current) return;

        const saved = profile.defaultAddress;
        const center =
            saved && saved.lat != null && saved.lng != null
                ? { lat: saved.lat, lng: saved.lng }
                : MAP_CENTER;

        const map = new kakao.maps.Map(mapElRef.current, {
          center: new kakao.maps.LatLng(center.lat, center.lng),
          level: 4,
        });
        kakao.maps.event.addListener(map, "click", (e) => {
          handlePick(e.latLng.getLat(), e.latLng.getLng());
        });

        kakaoRef.current = kakao;
        mapRef.current = map;
        setMapReady(true);
      } catch {
        if (!cancelled) {
          setMapError("지도를 불러오지 못했습니다. 위 검색창으로 주소를 지정해 주세요.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [profile, handlePick]);

  // 선택된 기본 주소가 바뀌면 마커 이동
  useEffect(() => {
    if (!mapReady || !defaultAddress || defaultAddress.lat == null) return;
    placeMarker(kakaoRef.current, mapRef.current, markerRef, defaultAddress.lat, defaultAddress.lng);
  }, [mapReady, defaultAddress]);

  const handleSearch = async () => {
    if (!keyword.trim()) return;
    setSearching(true);
    setError("");
    try {
      const places = await searchPlacesByKeyword(keyword.trim());
      setResults(places);
      if (places.length === 0) setError("검색 결과가 없습니다.");
    } catch {
      setError("주소 검색에 실패했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSearching(false);
    }
  };

  const handleSelect = (place) => {
    setMessage("");
    setDefaultAddress({ address: place.address, lat: place.lat, lng: place.lng });
    setKeyword(place.placeName);
    setResults([]);
  };


  const handleSave = async () => {
    setMessage("");
    setError("");

    if (!name.trim()) {
      setError("이름을 입력해 주세요.");
      return;
    }

    if (!nickname.trim()) {
      setError("닉네임을 입력해 주세요.");
      return;
    }

    if (saving) return;

    setSaving(true);

    try {
      // 이름, 닉네임 저장
      const serverProfile = await updateMyServerProfile(
          accessToken,
          name.trim(),
          nickname.trim()
      );

      // 기본 주소 저장
      const saved = await updateMyProfile({
        nickname: serverProfile.nickname,
        defaultAddress,
      });

      setProfile(saved);
      setName(serverProfile.name || "");
      setNickname(serverProfile.nickname || "");

      setMessage(
          password
              ? "프로필이 저장되었습니다. 비밀번호 변경은 아직 지원되지 않습니다."
              : "프로필이 정상적으로 저장되었습니다."
      );

      setPassword("");
    } catch (err) {
      setError(
          err.message || "프로필 저장에 실패했습니다."
      );
    } finally {
      setSaving(false);
    }
  };

  if (!profile) return <div className="mp-page">불러오는 중...</div>;

  const hasCoords = defaultAddress && defaultAddress.lat != null;

  return (
      <div className="mp-page">
        <header className="mp-header">
          <button
              type="button"
              className="mp-back-button"
              onClick={onBack}
              aria-label="홈 화면으로 돌아가기"
              title="뒤로 가기"
          >
            ←
          </button>

          <h1 className="mp-header-title">마이페이지</h1>
        </header>

        <div className="mp-body">
          <section className="mp-left">
            <div className="mp-avatar">
              {!selectedImage && (selectedAvatar || savedAvatar) ? (
                  <span role="img" aria-label="선택한 프로필 아바타" style={{ fontSize: 44, lineHeight: 1 }}>
                  {selectedAvatar || savedAvatar}
                </span>
              ) : profileImageUrl || (!selectedAvatar && !savedAvatar && profile.profileImageUrl) ? (
                  <img
                      src={profileImageUrl || profile.profileImageUrl}
                      alt="프로필"
                      style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }}
                  />
              ) : (
                  <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#9a9a9a" strokeWidth="1.8" strokeLinecap="round">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
                  </svg>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              <label
                  style={{ ...photoButtonStyle, cursor: uploadingImage ? "not-allowed" : "pointer", opacity: uploadingImage ? 0.55 : 1 }}
              >
                사진 선택
                <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/jpeg,image/png"
                    disabled={uploadingImage}
                    onChange={handleSelectImage}
                    style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
                />
              </label>
              <button
                  type="button"
                  disabled={!selectedImage || uploadingImage}
                  onClick={handleUploadImage}
                  style={{ ...photoButtonStyle, cursor: selectedImage && !uploadingImage ? "pointer" : "not-allowed", opacity: !selectedImage || uploadingImage ? 0.55 : 1 }}
              >
                {uploadingImage ? "업로드 중..." : "사진 저장"}
              </button>
            </div>
            <div style={{ marginBottom: 12 }}>
              <p className="mp-label" style={{ marginBottom: 8 }}>기본 아바타 선택</p>
              <div role="group" aria-label="기본 프로필 아바타 선택" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                {DEFAULT_AVATARS.map((emoji) => {
                  const selected = (!selectedImage && (selectedAvatar || savedAvatar)) === emoji;
                  return (
                      <button
                          key={emoji}
                          type="button"
                          aria-label={`${emoji} 아바타 선택`}
                          aria-pressed={selected}
                          disabled={uploadingImage}
                          onClick={() => handleSelectAvatar(emoji)}
                          style={{
                            width: 42, height: 42, borderRadius: 10,
                            border: selected ? "2px solid #4f46e5" : "1px solid #d1d5db",
                            background: selected ? "#eef2ff" : "#fff",
                            fontSize: 24, cursor: uploadingImage ? "not-allowed" : "pointer",
                            display: "inline-flex", alignItems: "center", justifyContent: "center",
                          }}
                      >
                        {emoji}
                      </button>
                  );
                })}
              </div>
              <button
                  type="button"
                  disabled={!selectedAvatar || uploadingImage}
                  onClick={handleSaveAvatar}
                  style={{ ...photoButtonStyle, cursor: selectedAvatar && !uploadingImage ? "pointer" : "not-allowed", opacity: !selectedAvatar || uploadingImage ? 0.55 : 1 }}
              >
                {uploadingImage && selectedAvatar ? "저장 중..." : "아바타 저장"}
              </button>
            </div>
            {selectedImage && <p style={{ fontSize: 12, margin: "0 0 8px" }}>선택된 파일: {selectedImage.name}</p>}
            {imageError && <p className="mp-error" role="alert">{imageError}</p>}
            {imageMessage && <p className="mp-ok" role="status">{imageMessage}</p>}
            <label className="mp-label">이름</label>

            <div className="mp-field mp-field--readonly">
              <IconPerson />
              <input
                  type="text"
                  value={name}
                  placeholder="이름을 입력해주세요"
                  maxLength={50}
                  readOnly
                  aria-label="이름 (수정 불가)"
                  title="이름은 변경할 수 없습니다."
              />
            </div>

            <label className="mp-label">닉네임</label>
            <div className="mp-field">
              <IconPerson />
              <input
                  type="text"
                  value={nickname}
                  placeholder="username"
                  maxLength={20}
                  onChange={(e) => setNickname(e.target.value)}
              />
            </div>

            <label className="mp-label">이메일</label>
            <div className="mp-field mp-field--readonly">
              <IconMail />
              <input type="email" value={email} placeholder="로그인 이메일 조회 중" readOnly aria-label="이메일 (수정 불가)" title="이메일은 변경할 수 없습니다." />
            </div>

            {emailError && <p className="mp-error" role="alert">{emailError}</p>}

            <label className="mp-label">비밀번호</label>
            <div className="mp-field">
              <IconLock />
              <input
                  type="password"
                  value={password}
                  placeholder="password"
                  autoComplete="new-password"
                  onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </section>

          <div className="mp-divider" />

          <section className="mp-right">
            <div className="mp-search-wrap">
              <div className="mp-search">
                <button type="button" className="mp-search-btn" onClick={handleSearch} aria-label="검색" disabled={searching}>
                  <IconSearch />
                </button>
                <input
                    type="text"
                    value={keyword}
                    placeholder="내 위치 찾기..."
                    onChange={(e) => setKeyword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                />
              </div>
              {results.length > 0 && (
                  <ul className="mp-results">
                    {results.map((p) => (
                        <li key={p.id}>
                          <button type="button" onClick={() => handleSelect(p)}>
                            <strong>{p.placeName}</strong>
                            <span>{p.address}</span>
                          </button>
                        </li>
                    ))}
                  </ul>
              )}
            </div>

            <div ref={mapElRef} className="mp-map" />
            {mapError && <p className="mp-error">{mapError}</p>}

            <p className="mp-current">
              {defaultAddress
                  ? `기본 주소: ${defaultAddress.address}`
                  : "검색하거나 지도를 눌러 기본 주소를 지정해 주세요."}
            </p>
            {defaultAddress && !hasCoords && (
                <p className="mp-error">좌표가 없는 주소입니다. 검색하거나 지도를 눌러 다시 선택해 주세요.</p>
            )}
          </section>
        </div>

        {error && <p className="mp-error mp-center">{error}</p>}
        {message && <p className="mp-ok mp-center">{message}</p>}

        <button type="button" className="mp-save" onClick={handleSave} disabled={saving}>
          {saving ? "저장 중..." : "저장하기"}
        </button>
      </div>
  );
}