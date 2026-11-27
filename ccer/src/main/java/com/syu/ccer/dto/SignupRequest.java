package com.syu.ccer.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SignupRequest(

        @NotBlank(message = "이메일을 입력해주세요.")
        @Email(message = "올바른 이메일 형식이 아닙니다.")
        String email,

        @NotBlank(message = "비밀번호를 입력해주세요.")
        @Size(min = 8, message = "비밀번호는 최소 8자 이상이어야 합니다.")
        String password,

        // 사용자 실명
        @Size(max = 50, message = "이름은 50자 이하로 입력해주세요.")
        String name,

        // 사용자 닉네임
        @Size(max = 20, message = "닉네임은 20자 이하로 입력해주세요.")
        String nickname

) {
}