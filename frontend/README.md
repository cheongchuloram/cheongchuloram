# React + Vite


This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Kakao Maps Services

Set your Kakao JavaScript key locally in `frontend/.env.local` (do not commit this file):

```text
VITE_KAKAO_MAP_KEY=your_kakao_javascript_key
```

Register the frontend's local development and deployed domains in the Kakao Developers app settings. A JavaScript key is visible in the browser by design, so restrict its allowed domains and never use a REST API key here.

`src/services/kakaoMapService.js` loads the Maps SDK with the `services` library on demand and exports:

- `searchPlacesByKeyword(keyword)`: resolves to places in the shape `{ id, placeName, address, lat, lng }`, or an empty list if there are no matches. Coordinates are numbers; road address is preferred when available.
- `getAddressFromCoords(lat, lng)`: resolves to the road-address text, falling back to the parcel address when needed.

Both functions return promises and reject with an error if the SDK, key, coordinates, or request is invalid. Call `getAddressFromCoords` with GPS latitude and longitude to retrieve the address string.

## Balanced public-transit meeting points

The room's **공평한 장소 계산하기** action requests transit routes from the Spring Boot backend, which calls Kakao's public-transit routing REST API and ranks nearby candidate stations in Seoul by the difference between the longest and shortest member travel time, then by average travel time. Set the Kakao **REST API key** in the backend environment as `KAKAO_REST_API_KEY`; do not put it in a `VITE_` variable or expose it in the frontend. The backend reads it from `kakao.maps.rest-api-key` in `application.properties`.

For local development, the Vite `/api` proxy forwards requests to `http://localhost:8080`. `ccer/run-local.ps1` loads backend environment variables from `ccer/.env`, so make `KAKAO_REST_API_KEY` available there when using that script. Keep the REST key out of source control. If the deployed frontend and backend use separate origins, set `VITE_API_URL` to the backend base URL in the frontend deployment environment. Restart the backend after changing `KAKAO_REST_API_KEY`, and restart/rebuild the frontend after changing `VITE_API_URL`.

Each participant must register an origin using the location button before calculating. Do not use a fallback/default coordinate as a participant origin. Kakao Maps public-transit API quotas and additional-use charges apply because each calculation requests routes for members and candidate stations.

## Playwright E2E

`frontend`에서 설치하고 실행합니다.

```powershell
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run test:e2e:mock
```

이미 설치된 Microsoft Edge를 쓰려면 브라우저 설치 대신 `$env:E2E_BROWSER_CHANNEL = 'msedge'`를 설정합니다. Playwright는 `http://localhost:15173`에서 Vite를 시작합니다. 포트가 사용 중이면 실행을 중단합니다. Mock 프로젝트는 HTTP와 Kakao Maps SDK를 대체하고, 방 참가자 조회와 출발지 저장 API도 대체해 추천 응답 처리를 검증합니다. Spring Boot와 외부 API 호출은 발생하지 않습니다.

### 실연동

전용 Supabase 프로젝트의 DB와 인증 계정 두 개를 준비합니다. Spring은 스키마를 자동 생성하지 않으므로 테스트 DB에 서비스와 동일한 테이블 구조가 필요합니다. 아래 이름에 해당하는 테스트 전용 값은 `ccer/.env` 또는 서버를 실행하는 셸의 환경변수에 설정합니다.

- DB와 인증에 필요한 `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`
- 추천에 필요한 `KAKAO_REST_API_KEY`
- 서버가 요구하는 `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`

별도의 PowerShell에서 `ccer`로 이동한 다음 Java 21로 실행합니다. 기존 `run-local.ps1`은 저장소에 지정된 Supabase 주소를 설정하므로 아래 명령으로 격리 설정을 직접 사용합니다.

```powershell
$env:SERVER_PORT = '18080'
$env:SERVER_ADDRESS = '127.0.0.1'
.\gradlew.bat bootRun
```

`frontend/.env.e2e.local`에 아래 변수의 실제 테스트 전용 값을 넣습니다. 두 회원은 로그인 가능한 상태여야 하고, `NAME`은 방 화면에서 보여야 할 서로 다른 참가자 이름입니다. 기존 Vite 환경에 JavaScript 키가 있으면 다시 입력할 필요가 없습니다. Kakao JavaScript 키에는 테스트 주소 `http://localhost:15173`을 등록합니다. 두 환경 파일은 Git에서 무시됩니다.

```dotenv
E2E_ISOLATED=1
E2E_A_EMAIL=
E2E_A_PASSWORD=
E2E_A_NAME=
E2E_B_EMAIL=
E2E_B_PASSWORD=
E2E_B_NAME=
VITE_KAKAO_MAP_KEY=
```

`E2E_ISOLATED=1`은 실행 중인 백엔드가 전용 테스트 DB와 Supabase Auth를 사용함을 확인한 경우에만 설정합니다. `frontend`에서 실행합니다.

```powershell
npm.cmd run test:e2e:live
npx.cmd playwright show-report
```

일반 개발 프론트엔드는 `npm.cmd run dev`로 시작합니다. 테스트 프론트엔드는 위 Playwright 명령이 자동으로 관리하며 API를 `localhost:18080`으로 프록시합니다. `npm.cmd run test:e2e`는 두 프로젝트를 실행합니다. 격리 확인과 계정·지도 변수가 없으면 실연동은 건너뜁니다. 추천 버튼은 실연동 실행당 한 번 클릭하며 테스트 재시도는 없습니다. 백엔드 설정상 추천 요청 하나가 카카오 경로 API를 최대 75회 호출할 수 있습니다.

HTML 리포트는 `playwright-report/`, 실패 산출물은 `test-results/`에서 확인할 수 있습니다. Mock 실패는 스크린샷과 Playwright Trace를 보존합니다. 실연동 실패는 입력 필드를 가린 화면과 HTTP 메서드·경로·상태만 담은 로그를 보존합니다. 실연동에서 원본 Trace를 켜면 비밀번호, 토큰, 키가 기록될 수 있습니다.

실연동은 새 방 하나를 생성하며 생성된 방 ID와 코드를 리포트에 첨부합니다. 현재 API로 마지막 방장을 퇴장시키거나 방을 삭제할 수 없으므로 방 삭제를 자동화하지 않습니다. 격리 테스트 DB에서 해당 실행에 첨부된 방 ID와 코드가 일치하는지 확인한 후 그 방 및 연관 멤버·출발지 행만 정리합니다. 전용 계정과 다른 방은 재사용할 수 있습니다.

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

