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

The room's **공평한 장소 계산하기** action requests transit routes from the Spring Boot backend, which calls Kakao's public-transit routing REST API. It evaluates up to 15 nearby stations in batches of 8, 4, and 3, stopping after a batch finds a candidate with a travel-time gap of 10 minutes or less and an average of at most 45 minutes. It returns up to three complete candidates. Candidates meeting the 10-minute target rank first by average travel time and then maximum travel time; if none meet it, the smallest-gap candidates are shown as alternatives and the UI labels them as above the target. Each request is capped at 75 outbound API attempts, including retries, and reuses duplicate routes within that request. A PostgreSQL daily counter applies an internal 800-call budget, leaving the assumed 200-call reserve; it is not a guarantee of Kakao's actual quota. The counter uses `Asia/Seoul` by default and can be changed with `KAKAO_API_USAGE_TIME_ZONE`; confirm Kakao's actual quota, reset window, and usage in the developer console. The internal budget can be configured with `KAKAO_API_DAILY_LIMIT`. Set the Kakao **REST API key** in the backend environment as `KAKAO_REST_API_KEY`; do not put it in a `VITE_` variable or expose it in the frontend. The backend reads it from `kakao.maps.rest-api-key` in `application.properties`. The backend creates `kakao_api_daily_usage` in PostgreSQL at startup if it does not exist.

For local development, the Vite `/api` proxy forwards requests to `http://localhost:8080`. `ccer/run-local.ps1` loads backend environment variables from `ccer/.env`, so make `KAKAO_REST_API_KEY` available there when using that script. Keep the REST key out of source control. If the deployed frontend and backend use separate origins, set `VITE_API_URL` to the backend base URL in the frontend deployment environment. Restart the backend after changing `KAKAO_REST_API_KEY`, and restart/rebuild the frontend after changing `VITE_API_URL`.

Each participant must register an origin using the location button before calculating. Do not use a fallback/default coordinate as a participant origin. Kakao Maps public-transit API quotas and possible additional-use charges apply; the internal 800-call daily budget does not replace checking Kakao's console quota and billing settings.

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

