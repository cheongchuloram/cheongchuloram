import "./RoomCard.css";

const PersonIcon = ({ size = 20, color = "#fff" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round">
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
  </svg>
);
// 출발지 설정 여부: hasOrigin이 있으면 그 값, 없으면 좌표가 있는지로 판단
const hasOrigin = (m) =>
  typeof m.hasOrigin === "boolean"
      ? m.hasOrigin
      : m.lat != null &&
      m.lng != null &&
      Number.isFinite(Number(m.lat)) &&
      Number.isFinite(Number(m.lng));
export default function RoomCard({
  title,
  code,
  members,
  meetingPoints = [],
  calculationError = "",
  isCalculating = false,
  onChangeLocation,
  onCalculate,
  onSelectMeetingPoint,
}) {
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
      <div className="rc-origin-summary">
        출발지 설정 {members.filter(hasOrigin).length}/{members.length}
      </div>   

      <ul className="rc-members">
        {members.map((m) => (
          <li key={m.name} className="rc-member">
            <div className="rc-member-row">
              <div className="rc-avatar" style={{ background: m.color }}>
                <PersonIcon />
              </div>
              <span className="rc-name">
                {m.name ?? m.nickname}
                {m.isHost && <em className="rc-tag">방장</em>}
              </span>
              <button
                className="rc-btn-change"
                onClick={() => onChangeLocation?.(m.name)}
                type="button"
              >
                {m.me ? "내 위치 변경" : "출발지 설정"}
              </button>
            </div>
            <div className={hasOrigin(m) ? "rc-addr" : "rc-addr rc-addr--empty"}>
              {hasOrigin(m) ? m.address : "출발지 미설정"}
            </div>
          </li>
        ))}
      </ul>

      <button
        className="rc-btn-calc"
        disabled={isCalculating}
        onClick={onCalculate}
        type="button"
      >
        {isCalculating ? "대중교통 시간 계산 중..." : "공평한 장소 계산하기"}
      </button>
      {calculationError && (
        <p className="rc-calc-error" role="alert">{calculationError}</p>
      )}
      {meetingPoints.length > 0 && (
        <section className="rc-recommendations" aria-label="이동 시간 편차가 적은 장소">
          <h3>이동 시간 편차가 적은 장소</h3>
          <ol>
            {meetingPoints.map((point) => (
              <li key={point.stationName}>
                <button
                  className="rc-recommendation"
                  onClick={() => onSelectMeetingPoint?.(point)}
                  type="button"
                >
                  <span className="rc-recommendation-heading">
                    <strong>{point.stationName}</strong>
                    <span>
                      {point.timeSpreadMinutes <= 10 ? "10분 이내" : "기준 초과"}
                      {` · 편차 ${point.timeSpreadMinutes}분`}
                    </span>
                  </span>
                  <span>평균 {point.averageMinutes}분</span>
                  <span className="rc-travel-times">
                    {point.memberTravelTimes.map((travelTime) =>
                      `${travelTime.name} ${travelTime.minutes}분 (환승 ${travelTime.transfers}회 · 도보 ${travelTime.walkingDistanceMeters}m/${travelTime.walkingTimeMinutes}분)`,
                    ).join(" · ")}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <p>편차 10분 이내 후보를 우선하고, 없으면 편차가 작은 순으로 표시합니다.</p>
        </section>
      )}

      <div className="rc-chevron">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#333333" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 15l6-6 6 6" />
        </svg>
      </div>
    </div>
  );
}