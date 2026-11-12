import { useEffect, useState } from "react";
import { searchPlacesByKeyword } from "../services/kakaoMapService";
import { getMyProfile, updateMyProfile } from "../services/profileService";
import "./MyPage.css";

export default function MyPage({ onBack }) {
  const [profile, setProfile] = useState(null);
  const [nickname, setNickname] = useState("");
  const [defaultAddress, setDefaultAddress] = useState(null);
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    getMyProfile().then((p) => {
      setProfile(p);
      setNickname(p.nickname);
      setDefaultAddress(p.defaultAddress);
    });
  }, []);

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
    setDefaultAddress({
      address: place.address,
      lat: place.lat,
      lng: place.lng,
    });
    setResults([]);
    setKeyword("");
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
      setMessage("저장되었습니다.");
    } catch {
      setError("저장에 실패했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSaving(false);
    }
  };

  if (!profile) return <div className="mypage">불러오는 중...</div>;

  return (
    <div className="mypage">
      <header className="mypage__header">
        <button type="button" onClick={onBack}>← 뒤로</button>
        <h1>마이페이지</h1>
      </header>

      <section className="mypage__section">
        <div className="mypage__avatar">
          {/* 2.2.6 프로필 사진 업로드와 연결할 자리 */}
          {profile.profileImageUrl ? (
            <img src={profile.profileImageUrl} alt="프로필" />
          ) : (
            <span>사진</span>
          )}
        </div>
        <label>
          이메일
          <input type="email" value={profile.email} readOnly />
        </label>
        <label>
          닉네임
          <input
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={20}
          />
        </label>
      </section>

      <section className="mypage__section">
        <h2>기본 주소</h2>
        <p className="mypage__current">
            {defaultAddress ? defaultAddress.address : "등록된 주소가 없습니다."}
        </p>
            {defaultAddress && defaultAddress.lat == null && (
            <p className="mypage__error">
            좌표가 없는 주소입니다. 아래에서 검색해 다시 선택하면 출발지 계산에 사용할 수 있어요.
            </p>
            )}
        <div className="mypage__search">
          <input
            type="text"
            value={keyword}
            placeholder="장소 또는 주소 검색"
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          />
          <button type="button" onClick={handleSearch} disabled={searching}>
            {searching ? "검색 중..." : "검색"}
          </button>
        </div>
        <ul className="mypage__results">
          {results.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => handleSelect(p)}>
                <strong>{p.placeName}</strong>
                <span>{p.address}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {error && <p className="mypage__error">{error}</p>}
      {message && <p className="mypage__ok">{message}</p>}

      <button
        type="button"
        className="mypage__save"
        onClick={handleSave}
        disabled={saving}
      >
        {saving ? "저장 중..." : "저장"}
      </button>
    </div>
  );
}