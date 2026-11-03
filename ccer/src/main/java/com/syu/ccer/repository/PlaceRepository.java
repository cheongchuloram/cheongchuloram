package com.syu.ccer.repository;

import com.syu.ccer.entity.Place;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PlaceRepository extends JpaRepository<Place, Long> {

    List<Place> findByCategoryOrderByNameAsc(String category);
}