
package com.syu.ccer.service;

import com.syu.ccer.repository.RoomDepartureRepository;
import com.syu.ccer.repository.RoomMemberRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class AccountDataCleanupService {

    private final RoomDepartureRepository departureRepository;
    private final RoomMemberRepository memberRepository;

    public AccountDataCleanupService(
            RoomDepartureRepository departureRepository,
            RoomMemberRepository memberRepository
    ) {
        this.departureRepository = departureRepository;
        this.memberRepository = memberRepository;
    }

    @Transactional
    public void deleteUserData(UUID userId) {

        departureRepository.deleteAllByUserId(userId);

        memberRepository.deleteAllByUserId(userId);
    }
}
