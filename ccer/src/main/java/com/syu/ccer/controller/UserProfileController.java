package com.syu.ccer.controller;

import com.syu.ccer.service.SupabaseTokenService;
import com.syu.ccer.service.UserProfileService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/users/me")
public class UserProfileController {

    private final UserProfileService profileService;
    private final SupabaseTokenService tokenService;

    public UserProfileController(
            UserProfileService profileService,
            SupabaseTokenService tokenService
    ) {
        this.profileService = profileService;
        this.tokenService = tokenService;
    }

    // 프로필 수정 요청 DTO
    public record UpdateProfileRequest(
            @NotBlank(message = "이름을 입력해주세요.")
            @Size(max = 50)
            String name,

            @NotBlank(message = "닉네임을 입력해주세요.")
            @Size(max = 20)
            String nickname
    ) {
    }

    // 1. 내 프로필 조회
    @GetMapping
    public ResponseEntity<UserProfileService.ProfileResponse> getMyProfile(
            @RequestHeader("Authorization") String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);

        return ResponseEntity.ok(
                profileService.getMyProfile(userId)
        );
    }

    // 2. 내 프로필 등록 또는 수정
    @PatchMapping
    public ResponseEntity<UserProfileService.ProfileResponse> updateMyProfile(
            @RequestHeader("Authorization") String authorization,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        UUID userId = tokenService.getUserId(authorization);

        return ResponseEntity.ok(
                profileService.updateMyProfile(
                        userId,
                        request.name(),
                        request.nickname()
                )
        );
    }

    public record UpdateProfileImageRequest(
            String profileImagePath
    ) {
    }

    // 프로필 사진 경로 저장
    // 프로필 사진 경로 저장
    @PatchMapping("/image")
    public ResponseEntity<UserProfileService.ProfileResponse> updateProfileImage(
            @RequestHeader("Authorization") String authorization,
            @RequestBody UpdateProfileImageRequest request
    ) {
        System.out.println("[PROFILE IMAGE] 1. PATCH 요청 도착");

        UUID userId = tokenService.getUserId(authorization);

        System.out.println("[PROFILE IMAGE] 2. 사용자 인증 성공");

        UserProfileService.ProfileResponse result =
                profileService.updateMyProfileImage(
                        userId,
                        request.profileImagePath()
                );

        System.out.println("[PROFILE IMAGE] 3. DB 저장 성공");

        return ResponseEntity.ok(result);
    }
}