const SUPABASE_URL = (
    import.meta.env.VITE_SUPABASE_URL || ""
).replace(/\/$/, "");

const SUPABASE_KEY =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";

const API_URL = (
    import.meta.env.VITE_API_URL || ""
).replace(/\/$/, "");

const BUCKET_NAME = "profile-images";

const MAX_FILE_SIZE = 2 * 1024 * 1024;

const ALLOWED_TYPES = {
    "image/jpeg": "jpg",
    "image/png": "png",
};

async function readError(response, fallbackMessage) {
    try {
        const data = await response.json();
        return data.message || data.error || fallbackMessage;
    } catch {
        return fallbackMessage;
    }
}

// 사진 파일 유효성 검사
function validateImageFile(file) {
    if (!file) {
        throw new Error("프로필 사진을 선택해주세요.");
    }

    if (!ALLOWED_TYPES[file.type]) {
        throw new Error("JPG 또는 PNG 이미지만 업로드할 수 있습니다.");
    }

    if (file.size > MAX_FILE_SIZE) {
        throw new Error("프로필 사진은 2MB 이하만 업로드할 수 있습니다.");
    }

    if (file.size === 0) {
        throw new Error("비어 있는 파일은 업로드할 수 없습니다.");
    }
}

// Supabase Storage에 업로드하고 DB에 경로 저장
export async function uploadProfileImage(file, accessToken) {
    if (!accessToken) {
        throw new Error("로그인이 필요합니다.");
    }

    if (!SUPABASE_URL || !SUPABASE_KEY) {
        throw new Error("Supabase 환경변수가 설정되지 않았습니다.");
    }

    validateImageFile(file);

    // 1. 백엔드에서 현재 로그인한 사용자 UUID 조회
    const profileResponse = await fetch(
        `${API_URL}/api/users/me`,
        {
            headers: {
                Authorization: `Bearer ${accessToken}`,
            },
        }
    );

    if (!profileResponse.ok) {
        throw new Error(
            await readError(profileResponse, "회원정보 조회에 실패했습니다.")
        );
    }

    const profile = await profileResponse.json();
    const userId = profile.userId;

    if (!userId) {
        throw new Error("사용자 ID를 확인할 수 없습니다.");
    }

    // 2. 사용자별 고유 이미지 경로 생성
    const extension = ALLOWED_TYPES[file.type];
    const fileName = `profile-${crypto.randomUUID()}.${extension}`;
    const profileImagePath = `${userId}/${fileName}`;

    // 3. Supabase Storage에 실제 사진 업로드
    const uploadResponse = await fetch(
        `${SUPABASE_URL}/storage/v1/object/${BUCKET_NAME}/${profileImagePath}`,
        {
            method: "POST",
            headers: {
                apikey: SUPABASE_KEY,
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": file.type,
                "x-upsert": "false",
            },
            body: file,
        }
    );

    if (!uploadResponse.ok) {
        throw new Error(
            await readError(uploadResponse, "프로필 사진 업로드에 실패했습니다.")
        );
    }

    // 4. Spring Boot API를 통해 이미지 경로를 DB에 저장
    const saveResponse = await fetch(
        `${API_URL}/api/users/me/image`,
        {
            method: "PATCH",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ profileImagePath }),
        }
    );

    if (!saveResponse.ok) {
        throw new Error(
            "사진은 Storage에 업로드되었지만 프로필 DB 저장에 실패했습니다."
        );
    }

    return await saveResponse.json();
}