import { useCallback, useEffect, useRef, useState } from "react";
import {
  searchPlacesByKeyword,
  getAddressFromCoords,
  loadKakaoMaps,
} from "../services/kakaoMapService";
import { getMyProfile, updateMyProfile } from "../services/profileService";
import "./MyPage.css";

// 지도 초기 중심(표시용). 기본 주소로 저장되는 값이 아니다.
const MAP_CENTER = { lat: 37.566826, lng: 126.978656 };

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

export default function MyPage({ onBack }) {
  const [profile, setProfile] = useState(null);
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

  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const kakaoRef = useRef(null);
  const markerRef = useRef(null);

  // 지도를 클릭했을 때: 좌표를 주소로 바꿔서 기본 주소로 선택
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

  // 프로필 불러오기
  useEffect(() => {
    getMyProfile().then((p) => {
      setProfile(p);
      setNickname(p.nickname);
      setDefaultAddress(p.defaultAddress);
    });
  }, []);

  // 지도 초기화 (프로필을 불러온 뒤 한 번만)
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
    if (!nickname.trim()) {
      setError("닉네임을 입력해 주세요.");
      return;
    }
    setSaving(true);
    try {
      const saved = await updateMyProfile({
        nickname: nickname.trim(),
        defaultAddress,
      });
      setProfile(saved);
      // 비밀번호는 저장하지 않는다 (서버 연동 후 지원)
      setMessage(
        password
          ? "저장되었습니다. 비밀번호 변경은 서버 연동 후 지원됩니다."
          : "저장되었습니다."
      );
      setPassword("");
    } catch {
      setError("저장에 실패했습니다. 잠시 후 다시 시도해 주세요.");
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
            {/* 2.2.6 프로필 사진 업로드와 연결할 자리 */}
            {profile.profileImageUrl ? (
              <img src={profile.profileImageUrl} alt="프로필" />
            ) : (
              <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#9a9a9a" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="12" cy="8" r="3.5" />
                <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
              </svg>
            )}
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
            <input type="email" value={profile.email} placeholder="example@email.com" readOnly />
          </div>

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