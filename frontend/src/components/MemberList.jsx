import "./MemberList.css";

// 출발지 설정 여부: hasOrigin이 있으면 그 값, 없으면 좌표가 있는지로 판단
function hasOrigin(m) {
  if (typeof m.hasOrigin === "boolean") return m.hasOrigin;
  return Number.isFinite(m.lat) && Number.isFinite(m.lng);
}

export default function MemberList({ members = [] }) {
  const readyCount = members.filter(hasOrigin).length;

  if (members.length === 0) {
    return <p className="memberlist__empty">참여자가 없습니다.</p>;
  }

  return (
    <section className="memberlist">
      <h2 className="memberlist__title">
        참여자 {members.length}명 · 출발지 설정 {readyCount}/{members.length}
      </h2>
      <ul className="memberlist__list">
        {members.map((m, i) => {
          const name = m.nickname ?? m.name ?? "이름 없음";
          const ready = hasOrigin(m);
          return (
            <li key={m.userId ?? `${name}-${i}`} className="memberlist__item">
              <span
                className="memberlist__avatar"
                style={m.color ? { background: m.color } : undefined}
              >
                {name[0]}
              </span>
              <span className="memberlist__name">
                {name}
                {m.me && <em className="memberlist__tag">나</em>}
                {m.isHost && <em className="memberlist__tag memberlist__tag--host">방장</em>}
              </span>
              <span className={ready ? "memberlist__ok" : "memberlist__wait"}>
                {ready ? "출발지 설정 완료" : "출발지 미설정"}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}