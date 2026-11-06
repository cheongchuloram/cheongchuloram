
# 스크립트가 있는 ccer 폴더로 이동
Set-Location $PSScriptRoot

# Supabase DB 연결 설정
$env:DB_URL = "jdbc:postgresql://aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres?sslmode=require"
$env:DB_USERNAME = "postgres.ivipvxhfgktmvitrrpoe"
$env:SUPABASE_URL = "https://ivipvxhfgktmvitrrpoe.supabase.co"

# .env 파일 경로
$envFile = Join-Path $PSScriptRoot ".env"

if (-not (Test-Path $envFile)) {
    Write-Error ".env 파일이 없습니다: $envFile"
    exit 1
}

# .env 파일의 환경변수 자동 등록
Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()

    # 빈 줄과 주석은 무시
    if ($line -eq "" -or $line.StartsWith("#")) {
        return
    }

    # 첫 번째 = 기준으로 이름과 값 분리
    $parts = $line -split "=", 2

    if ($parts.Count -eq 2) {
        $name = $parts[0].Trim()
        $value = $parts[1].Trim()

        # 따옴표로 둘러싸인 값 처리
        if ($value.Length -ge 2 -and (
            ($value.StartsWith('"') -and $value.EndsWith('"')) -or
            ($value.StartsWith("'") -and $value.EndsWith("'"))
        )) {
            $value = $value.Substring(1, $value.Length - 2)
        }

        if ($name -match '^[A-Za-z_][A-Za-z0-9_]*$') {
            [Environment]::SetEnvironmentVariable($name, $value, "Process")
        }
    }
}

# 필수 환경변수 확인
if ([string]::IsNullOrWhiteSpace($env:DB_PASSWORD)) {
    throw ".env에 DB_PASSWORD가 설정되지 않았습니다."
}

if ([string]::IsNullOrWhiteSpace($env:SUPABASE_PUBLISHABLE_KEY)) {
    throw ".env에 SUPABASE_PUBLISHABLE_KEY가 설정되지 않았습니다."
}

Write-Host "환경변수 로딩 완료. Spring Boot 실행 중..."

# Spring Boot 실행
.\gradlew.bat bootRun
