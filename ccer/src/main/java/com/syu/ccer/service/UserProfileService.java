package com.syu.ccer.service;

import com.syu.ccer.entity.UserProfile;
import com.syu.ccer.repository.UserProfileRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
public class UserProfileService {

    private final UserProfileRepository profileRepository;

    public UserProfileService(
            UserProfileRepository profileRepository
    ) {
        this.profileRepository = profileRepository;
    }

    // 프로필 응답 형식
    public record ProfileResponse(
            UUID userId,
            String name,
            String nickname,
            String profileImagePath
    ) {
        public static ProfileResponse from(UserProfile profile) {
            return new ProfileResponse(
                    profile.getUserId(),
                    profile.getName(),
                    profile.getNickname(),
                    profile.getProfileImagePath()
            );
        }
    }

    // 1. 내 프로필 조회
    @Transactional(readOnly = true)
    public ProfileResponse getMyProfile(UUID userId) {

        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "로그인이 필요합니다."
            );
        }

        return profileRepository.findById(userId)
                .map(ProfileResponse::from)
                .orElse(new ProfileResponse(
                        userId,
                        null,
                        null,
                        null
                ));
    }

    // 2. 내 프로필 등록 또는 수정
    @Transactional
    public ProfileResponse updateMyProfile(
            UUID userId,
            String name,
            String nickname
    ) {
        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "로그인이 필요합니다."
            );
        }

        String trimmedName = name == null ? "" : name.trim();
        String trimmedNickname = nickname == null ? "" : nickname.trim();

        if (trimmedName.isBlank() || trimmedName.length() > 50) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "이름은 1~50자로 입력해주세요."
            );
        }

        if (trimmedNickname.isBlank()
                || trimmedNickname.length() > 20) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "닉네임은 1~20자로 입력해주세요."
            );
        }

        UserProfile profile = profileRepository.findById(userId)
                .orElseGet(() -> new UserProfile(userId));

        profile.updateProfile(
                trimmedName,
                trimmedNickname
        );

        UserProfile saved = profileRepository.save(profile);

        return ProfileResponse.from(saved);
    }

    @Transactional
    public ProfileResponse updateMyProfileImage(
            UUID userId,
            String profileImagePath
    ) {
        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "로그인이 필요합니다."
            );
        }

        // 로그인한 사용자 본인의 폴더만 허용
        String expectedPrefix = userId.toString() + "/";

        if (profileImagePath == null
                || !profileImagePath.startsWith(expectedPrefix)
                || !profileImagePath.matches(
                "^[0-9a-fA-F-]{36}/profile-[0-9a-fA-F-]{36}\\.(jpg|jpeg|png)$"
        )) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "올바른 프로필 사진 경로가 아닙니다."
            );
        }

        UserProfile profile = profileRepository.findById(userId)
                .orElseGet(() -> new UserProfile(userId));

        profile.updateProfileImagePath(profileImagePath);

        return ProfileResponse.from(profileRepository.save(profile));
    }
}