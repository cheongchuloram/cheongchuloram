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

The room's **공평한 장소 계산하기** action requests transit routes from the Spring Boot backend, which calls Kakao's public-transit routing REST API. Candidates with a maximum-to-minimum travel-time gap of 15 minutes or less are preferred; otherwise candidates are ordered by the smallest gap first. Within the preferred group, the backend ranks by the internal score `mean × 0.15 + population standard deviation × 0.45 + time gap × 0.40 + max-time penalty`, where the max-time penalty starts above 45 minutes and adds 0.5 points per minute. These thresholds and weights are constants in `KakaoTransitService`; the score is not added to the API response. Set the Kakao **REST API key** in the backend environment as `KAKAO_REST_API_KEY`; do not put it in a `VITE_` variable or expose it in the frontend. The backend reads it from `kakao.maps.rest-api-key` in `application.properties`.

For local development, the Vite `/api` proxy forwards requests to `http://localhost:8080`. `ccer/run-local.ps1` loads backend environment variables from `ccer/.env`, so make `KAKAO_REST_API_KEY` available there when using that script. Keep the REST key out of source control. If the deployed frontend and backend use separate origins, set `VITE_API_URL` to the backend base URL in the frontend deployment environment. Restart the backend after changing `KAKAO_REST_API_KEY`, and restart/rebuild the frontend after changing `VITE_API_URL`.

Each participant must register an origin using the location button before calculating. Do not use a fallback/default coordinate as a participant origin. Kakao Maps public-transit API quotas and additional-use charges apply because each calculation requests routes for members and candidate stations.

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

