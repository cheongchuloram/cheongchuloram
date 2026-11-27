package com.syu.ccer.repository;

import com.syu.ccer.entity.UserProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface UserProfileRepository
        extends JpaRepository<UserProfile, UUID> {

    // 여러 사용자의 프로필을 한 번에 조회
    List<UserProfile> findByUserIdIn(List<UUID> userIds);

}
