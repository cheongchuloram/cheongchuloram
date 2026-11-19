import "./MemberList.css";

// 출발지 설정 여부: hasOrigin이 있으면 그 값, 없으면 좌표가 있는지로 판단
function hasOrigin(m) {
  if (typeof m.hasOrigin === "boolean") return m.hasOrigin;
  return Number.isFinite(m.lat) && Number.isFinite(m.lng);
}

const PersonIcon = ({ color }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round">
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
  </svg>
);

export default function MemberList({ members = [] }) {
  const readyCount = members.filter(hasOrigin).length;

  return (
    <section className="ml-wrap" aria-label="방 구성원">
      <header className="ml-header">
        <h2 className="ml-title">
          참여자 <span className="ml-count">{members.length}</span>
        </h2>
        {members.length > 0 && (
          <span className="ml-summary">
            출발지 설정 {readyCount}/{members.length}
          </span>
        )}
      </header>

      {members.length === 0 ? (
        <p className="ml-empty">참여자가 없습니다.</p>
      ) : (
        <ul className="ml-list">
          {members.map((m, i) => {
            const name = m.nickname ?? m.name ?? "이름 없음";
            const ready = hasOrigin(m);
            return (
              <li key={m.userId ?? `${name}-${i}`} className="ml-item">
                <div
                  className="ml-avatar"
                  style={m.color ? { background: m.color } : undefined}
                >
                  <PersonIcon color={m.color ? "#fff" : "#9a9a9a"} />
                </div>

                <div className="ml-info">
                  <div className="ml-name-row">
                    <span className="ml-name">{name}</span>
                    {m.me && <span className="ml-tag ml-tag--me">나</span>}
                    {m.isHost && <span className="ml-tag ml-tag--host">방장</span>}
                  </div>
                  <div className={ready ? "ml-addr" : "ml-addr ml-addr--empty"}>
                    {ready ? m.address || "주소 정보 없음" : "출발지를 아직 설정하지 않았어요"}
                  </div>
                </div>

                <span className={ready ? "ml-status ml-status--ok" : "ml-status ml-status--wait"}>
                  {ready ? "설정 완료" : "미설정"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}