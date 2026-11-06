import "./LocationModal.css";

export default function LocationModal({ onClose, onConfirm, onCurrentLocation }) {
  return (
    <div className="overlay">
      <div className="modal">
        <button className="back" onClick={onClose} aria-label="뒤로가기">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#222" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h2 className="modal-title">위치 설정</h2>
        <p className="modal-sub">내 현재 위치를 설정해주세요</p>

        <button className="btn-currentlocation" onClick={onCurrentLocation}>
          현재 위치로 설정하기
        </button>

        <div className="search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input placeholder="내 위치 찾기..." />
        </div>

        

        <div className="mini-map">
          <svg className="mini-pin" width="16" height="22" viewBox="0 0 16 22">
            <path d="M8 0C3.6 0 0 3.4 0 7.6 0 13 8 22 8 22s8-9 8-14.4C16 3.4 12.4 0 8 0z" fill="#e8742a" />
            <circle cx="8" cy="7.6" r="3" fill="#fff" />
          </svg>
        </div>

        

        <button className="btn-confirm" onClick={onConfirm}>
          이 위치로 설정 완료하기
        </button>
      </div>
    </div>
  );
}