
package com.syu.ccer;

import com.syu.ccer.repository.PlaceRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class PlaceRepositoryTest {

    @Autowired
    private PlaceRepository placeRepository;

    // 1. Supabase DB 연결 확인
    @Test
    void placesTableConnectionTest() {
        long count = placeRepository.count();

        System.out.println("places 테이블 데이터 수: " + count);

        assertTrue(count >= 0);
    }

    // 2. 서울 중간 지점 후보 10곳 조회
    @Test
    void midpointCandidatesTest() {

        var candidates =
                placeRepository.findByCategoryOrderByNameAsc("중간지점후보");

        System.out.println("중간 지점 후보 수: " + candidates.size());

        candidates.forEach(place ->
                System.out.println(
                        place.getName() + " / " + place.getCategory()
                )
        );

        assertEquals(10, candidates.size());
    }
}
