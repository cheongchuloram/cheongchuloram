
package com.syu.ccer;

import com.syu.ccer.dto.CoordinateRequest;
import com.syu.ccer.dto.MidpointRequest;
import com.syu.ccer.service.MidpointService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class MidpointServiceTest {

    @Autowired
    private MidpointService midpointService;

    @Test
    void fairDistanceRecommendationTest() {

        // 강남역 부근, 홍대입구역 부근
        MidpointRequest request = new MidpointRequest(
                List.of(
                        new CoordinateRequest(37.4979, 127.0276),
                        new CoordinateRequest(37.5568, 126.9237)
                )
        );

        // 중간 지점 추천
        var results = midpointService.recommend(request);

        // TOP 3 반환 여부 확인
        assertEquals(3, results.size());

        // 가장 먼 사람의 이동거리 기준 오름차순 확인
        for (int i = 0; i < results.size() - 1; i++) {

            assertTrue(
                    results.get(i).maxDistanceKm()
                            <= results.get(i + 1).maxDistanceKm(),
                    "공평한 이동거리 순서가 올바르지 않습니다."
            );
        }

        // 결과 출력
        results.forEach(result ->
                System.out.println(
                        result.name()
                                + " / 최대거리: "
                                + result.maxDistanceKm()
                                + "km / 총거리: "
                                + result.totalDistanceKm()
                                + "km"
                )
        );
    }
}
