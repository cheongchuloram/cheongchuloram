import {
    PLACE_CATEGORIES,
    PLACE_SEARCH_RADIUS,
    formatDistance,
} from "../services/placeCategories";

export default function PlaceRecommendationPanel({
    selectedMeetingPoint,
    selectedCategory,
    places,
    isLoading,
    error,
    selectedPlaceId,
    onSelectCategory,
    onSelectPlace,
}) {
    const radiusLabel =
        PLACE_SEARCH_RADIUS >= 1000
            ? `${PLACE_SEARCH_RADIUS / 1000}km`
            : `${PLACE_SEARCH_RADIUS}m`;

    return (
        <section className="place-recommendation-panel">
            <h3 className="place-panel-title">어떤 장소를 찾고 싶나요?</h3>

            <div className="place-category-grid">
                {PLACE_CATEGORIES.map((category) => (
                    <button
                        key={category.id}
                        type="button"
                        className={
                            selectedCategory?.id === category.id
                                ? "place-category-button active"
                                : "place-category-button"
                        }
                        onClick={() => onSelectCategory(category)}
                        disabled={!selectedMeetingPoint || isLoading}
                    >
                        <span className="place-category-icon">
                            {category.icon}
                        </span>
                        {category.name}
                    </button>
                ))}
            </div>

            {!selectedMeetingPoint && (
                <p className="place-panel-guide">
                    먼저 추천 결과에서 공평한 중간 지점을 선택해 주세요.
                </p>
            )}

            {selectedMeetingPoint && !selectedCategory && (
                <p className="place-panel-guide">
                    <strong>{selectedMeetingPoint.stationName}</strong> 주변에서
                    찾을 장소를 선택해 주세요.
                </p>
            )}

            {selectedCategory && (
                <div className="place-result-section">
                    <div className="place-result-header">
                        <strong>주변 {selectedCategory.name} 추천</strong>
                        {!isLoading && !error && (
                            <span>
                                반경 {radiusLabel} · 총 {places.length}개
                            </span>
                        )}
                    </div>

                    {isLoading && (
                        <p className="place-panel-loading">
                            주변 장소 검색 중...
                        </p>
                    )}

                    {error && (
                        <p className="place-panel-error" role="alert">
                            {error}
                        </p>
                    )}

                    {!isLoading && places.length > 0 && (
                        <div className="recommended-place-list">
                            {places.map((place) => (
                                <button
                                    type="button"
                                    key={place.id}
                                    className={
                                        selectedPlaceId === place.id
                                            ? "recommended-place-item selected"
                                            : "recommended-place-item"
                                    }
                                    onClick={() => onSelectPlace(place)}
                                >
                                    <div className="place-thumb">
                                        {selectedCategory.icon}
                                    </div>

                                    <div className="place-item-info">
                                        <strong>{place.placeName}</strong>
                                        <span className="place-item-address">
                                            {place.roadAddress ||
                                                place.address}
                                        </span>
                                        <span className="place-item-meta">
                                            📍 {formatDistance(place.distance)}
                                            {place.categoryLabel &&
                                                ` · ${place.categoryLabel}`}
                                        </span>
                                    </div>

                                    <span className="place-item-arrow">›</span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}