import "./RoomCard.css";

const PersonIcon = ({ size = 20, color = "#fff" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round">
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
  </svg>
);

export default function RoomCard({ title, code, members, onChangeLocation, onCalculate }) {
  return (
    <div className="rc-card">
      <h2 className="rc-title">{title}</h2>
      <div className="rc-code">
        참여코드:{code}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#777777" strokeWidth="2">
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15V6a2 2 0 0 1 2-2h9" />
        </svg>
      </div>

      <ul className="rc-members">
        {members.map((m) => (
          <li key={m.name} className="rc-member">
            <div className="rc-member-row">
              <div className="rc-avatar" style={{ background: m.color }}>
                <PersonIcon />
              </div>
              <span className="rc-name">{m.name}</span>
              {m.me && (
                <button className="rc-btn-change" onClick={onChangeLocation}>
                  내 위치 변경
                </button>
              )}
            </div>
            <div className="rc-addr">{m.address}</div>
          </li>
        ))}
      </ul>

      <button className="rc-btn-calc" onClick={onCalculate}>
        계산하기!
      </button>

      <div className="rc-chevron">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#333333" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 15l6-6 6 6" />
        </svg>
      </div>
    </div>
  );
}