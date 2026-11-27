package com.syu.ccer.service;

import com.syu.ccer.entity.UserProfile;
import com.syu.ccer.repository.UserProfileRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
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

    // 2. 내 프로필 수정 - 이름은 고정, 닉네임만 변경 가능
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

        String trimmedNickname =
                nickname == null ? "" : nickname.trim();

        if (trimmedNickname.isBlank()
                || trimmedNickname.length() > 20) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "닉네임은 1~20자로 입력해주세요."
            );
        }

        // DB에 저장된 회원 프로필 조회
        UserProfile profile = profileRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "회원 프로필이 없습니다."
                ));

        String savedName = profile.getName();

        if (savedName == null || savedName.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "등록된 이름이 없습니다. 회원정보를 확인해주세요."
            );
        }

        // 프론트엔드에서 어떤 이름을 보내더라도
        // DB에 저장된 기존 이름은 변경하지 않음
        profile.updateProfile(
                savedName,
                trimmedNickname
        );

        return ProfileResponse.from(
                profileRepository.save(profile)
        );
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

        // 회원가입 화면과 동일한 7종 기본 아바타
        boolean isDefaultAvatar = List.of(
                "avatar:👤",
                "avatar:🐱",
                "avatar:🐶",
                "avatar:🐰",
                "avatar:🐻",
                "avatar:🐼",
                "avatar:🦊"
        ).contains(profileImagePath);

        // 업로드한 사진은 반드시 본인의 UUID 폴더에 있어야 함
        String expectedPrefix = userId.toString() + "/";

        boolean isOwnPhoto =
                profileImagePath != null
                        && profileImagePath.startsWith(expectedPrefix)
                        && profileImagePath.matches(
                        "^[0-9a-fA-F-]{36}/profile-[0-9a-fA-F-]{36}\\.(jpg|jpeg|png)$"
                );

        if (!isDefaultAvatar && !isOwnPhoto) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "올바른 프로필 이미지 또는 아바타가 아닙니다."
            );
        }

        UserProfile profile = profileRepository.findById(userId)
                .orElseGet(() -> new UserProfile(userId));

        profile.updateProfileImagePath(profileImagePath);

        return ProfileResponse.from(profileRepository.save(profile));
    }
}