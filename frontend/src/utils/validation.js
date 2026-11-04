// 이메일 유효성 검사
export const validateEmail = (email) => {
    const cleanEmail = email ? email.trim() : ""; //앞뒤 공백 제거용
    const emailRegex = 
        /^[a-zA-Z0-9_%+-]+(?:\.[a-zA-Z0-9_%+-]+)*@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;
    return emailRegex.test(cleanEmail);
};

// 비밀번호 유효성 검사
export const validatePassword = (password) => {
    if (typeof password !== "string") return false;
    if (password.length < 8 || password.length>20){
        return false;
    }


    if (!/^[\x21-\x7E]+$/.test(password)) {
        return false;
    }

    const condition = [
        /[A-Z]/.test(password), /[a-z]/.test(password),
        /[0-9]/.test(password), /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/.test(password)
    ];

    return condition.filter(Boolean).length >= 2;
};

// 에러메시지(이메일)
export const getEmailVError = (email) => {
    const trimmedEmail = email ? email.trim() : "";
    if (!trimmedEmail) {
        return "이메일을 입력하세요";
    }
    if (!validateEmail(trimmedEmail)) {
        return "올바른 이메일 형식이 아닙니다 (예: user@example.com)"
    }

    return "";
};

// 에러메시지 (비밀번호)
export const getPasswordVError = (password) => {
    if (!password){
        return "비밀번호를 입력하세요";
    }
    if (password.length<8 || password.length>20) {
        return "비밀번호는 8자 이상 20자 이하로 입력해야 합니다";
    }

    if (/\p{Extended_Pictographic}/u.test(password)) {
        return "비밀번호는 영문 대문자, 소문자, 숫자, 특수문자만 사용할 수 있습니다";
    }

    if (!validatePassword(password)) {
        return "비밀번호는 영문 대문자, 소문자, 숫자, 특수문자 중 2종류 이상의 조합이어야 합니다";
    }

    return "";
}