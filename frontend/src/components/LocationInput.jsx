import { useState } from "react";
import "./LocationInput.css";

export default function LocationInput({ onSearch, onLocate }) {
  const [keyword, setKeyword] = useState("");
  const [searchError, setSearchError] = useState("");
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  async function handleSearch(event) {
	event.preventDefault();
	const trimmedKeyword = keyword.trim();
	if (!trimmedKeyword) {
	  setSearchError("검색할 장소나 주소를 입력해 주세요.");
	  setActionError("");
	  setMessage("");
	  return;
	}

	setSearchError("");
	setActionError("");
	setMessage("");
	setIsSearching(true);
	try {
	  const places = await onSearch(trimmedKeyword);
	  setMessage(
		places.length === 0
		  ? "검색 결과가 없습니다. 다른 검색어를 입력해 주세요."
		  : `장소 ${places.length}개를 찾았습니다.`,
	  );
	} catch (error) {
	  setActionError(error.message || "장소 검색에 실패했습니다.");
	} finally {
	  setIsSearching(false);
	}
  }

  async function handleLocate() {
	setSearchError("");
	setActionError("");
	setMessage("");
	setIsLocating(true);
	try {
	  await onLocate();
	} catch (error) {
	  setActionError(error.message || "현재 위치를 확인하지 못했습니다.");
	} finally {
	  setIsLocating(false);
	}
  }

  return (
	<section className="location-input" aria-labelledby="location-input-title">
	  <h2 id="location-input-title">장소 찾기</h2>
	  <form className="location-input__form" onSubmit={handleSearch} noValidate>
		<div className="location-input__search">
		  <label htmlFor="location-keyword">장소 이름 또는 주소</label>
		  <input
			aria-describedby={
			  searchError
				? "location-search-hint location-search-error"
				: "location-search-hint"
			}
			aria-invalid={Boolean(searchError)}
			autoComplete="street-address"
			id="location-keyword"
			name="keyword"
			onChange={(event) => {
			  setKeyword(event.target.value);
			  setSearchError("");
			}}
			placeholder="예: 서울역, 강남구 테헤란로"
			type="search"
			value={keyword}
		  />
		  <p className="location-input__hint" id="location-search-hint">
			장소 키워드나 주소를 입력하고 검색하세요.
		  </p>
		  <p
			aria-live="assertive"
			className="location-input__error"
			id="location-search-error"
			role="alert"
		  >
			{searchError}
		  </p>
		</div>
		<button
		  aria-label="장소 또는 주소 검색"
		  className="location-input__button location-input__button--search"
		  disabled={isSearching || isLocating}
		  type="submit"
		>
		  {isSearching ? "검색 중..." : "검색"}
		</button>
		<button
		  className="location-input__button location-input__button--location"
		  disabled={isSearching || isLocating}
		  onClick={handleLocate}
		  type="button"
		>
		  {isLocating ? "위치 확인 중..." : "현재 위치 찾기"}
		</button>
	  </form>
	  <p aria-live="polite" className="location-input__message" role="status">
		{message}
	  </p>
	  <p aria-live="assertive" className="location-input__error" role="alert">
		{actionError}
	  </p>
	</section>
  );
}
