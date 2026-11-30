import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import {
  calculate, codeText, createRoom, enterCode, login, recommendations, setOrigin,
  transitPath, verifyRecommendation, waitForApi,
} from './ui.js';

const room = { roomId: 1, roomCode: '123456' };
const origins = [
  { keyword: '서울 시청역', address: '서울 중구 세종대로', lat: 37.5657, lng: 126.977 },
  { keyword: '서울 강남역', address: '서울 강남구 강남대로', lat: 37.4979, lng: 127.0276 },
];

test.beforeEach(async ({ context, baseURL }) => {
  const me = { userId: 'mock-a', name: '테스트 A', me: true, host: true };
  const other = { userId: 'mock-b', name: '테스트 B', ...origins[1] };
  await context.route('**/*', async (route) => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin !== baseURL) return route.abort();
    if (pathname === '/api/auth/login') {
      return route.fulfill({ json: { access_token: 'mock-token', expires_in: 3600 } });
    }
    if (pathname === '/api/rooms/my') return route.fulfill({ json: [] });
    if (pathname === '/api/rooms') return route.fulfill({ json: room });
    if (pathname === '/api/rooms/1/members') return route.fulfill({ json: [me, other] });
    if (pathname === '/api/rooms/123456/departures/me' && route.request().method() === 'PUT') {
      const { latitude: lat, longitude: lng, address } = route.request().postDataJSON();
      Object.assign(me, { lat, lng, address });
      return route.fulfill({ json: { latitude: lat, longitude: lng, address } });
    }
    if (/^\/api\/rooms\/\d{6}\/join$/.test(pathname)) return route.fulfill({ status: 404 });
    if (pathname === '/api/rooms/1/appointment') {
      return route.fulfill({ json: { hasAppointment: false } });
    }
    if (pathname.startsWith('/api/')) return route.abort();
    return route.continue();
  });
  await context.routeWebSocket('**/*', (socket) => socket.close());
  await context.addInitScript((places) => {
    class MapMock {
      setCenter() {}
      panTo() {}
      setBounds() {}
    }
    class Marker {
      setMap() {}
    }
    class CustomOverlay {
      constructor(options = {}) {
      this.options = options;
    }

      setMap() {}
      setPosition() {}
      setContent() {}
      setVisible() {}
    }
    class LatLngBounds {
      extend() {}
    }
    class Places {
      keywordSearch(keyword, callback) {
        const place = places.find((item) => item.keyword === keyword);
        callback(place ? [{
          id: place.keyword, place_name: place.keyword, address_name: place.address,
          x: String(place.lng), y: String(place.lat),
        }] : [], place ? 'OK' : 'ZERO_RESULT');
        window.lastPlaceSearch = keyword;
      }
    }
    class Geocoder {
      coord2Address(lng, lat, callback) {
        const place = places.find((item) => item.lng === lng && item.lat === lat);
        callback(place ? [{ address: { address_name: place.address } }] : [], place ? 'OK' : 'ZERO_RESULT');
      }
    }
    window.kakao = {
      maps: {
        Map: MapMock,
        Marker,
        CustomOverlay,
        LatLngBounds,
        LatLng: class {},
        InfoWindow: class {
          close() {}
          open() {}
        },
        event: { addListener() {} },
        services: {
          Places,
          Geocoder,
          Status: {
            OK: 'OK',
            ZERO_RESULT: 'ZERO_RESULT',
          },
        },
      },
    };
  }, origins);
});

async function mockLogin(page) {
  await login(page, { email: `${randomUUID()}@example.invalid`, password: randomUUID() });
}

async function openRoom(page) {
  await mockLogin(page);
  await createRoom(page, 'Mock E2E');
  await expect(codeText(page, room.roomCode)).toBeVisible();
  await expect(page.getByRole('button', { name: '내 위치 변경' })).toBeVisible();
}

async function prepareLocalOrigins(page) {
  await openRoom(page);
  const pending = waitForApi(page, '/api/rooms/123456/departures/me', 'PUT');
  await setOrigin(page, page.getByRole('button', { name: '내 위치 변경' }), origins[0].keyword);
  expect((await pending).ok()).toBe(true);
  await expect(page.getByText('출발지 설정 2/2', { exact: true })).toBeVisible();
  for (const { address } of origins) await expect(page.getByText(address, { exact: true })).toBeVisible();
}

test('등록되지 않은 방 코드에 대한 404 메시지를 표시한다', async ({ page }) => {
  await mockLogin(page);
  const pending = waitForApi(page, '/api/rooms/000000/join', 'POST');
  await enterCode(page, '000000');
  expect((await pending).status()).toBe(404);
  await expect(page.getByRole('status')).toHaveText('존재하지 않는 방입니다.');
});

test('출발지가 미설정이면 추천 요청 없이 참가자를 안내한다', async ({ page }) => {
  let requests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === transitPath) requests++;
  });
  await openRoom(page);
  await calculate(page).click();
  await expect(page.getByRole('alert')).toContainText('출발지를 설정하지 않은 참가자:');
  expect(requests).toBe(0);
});

test('검색 결과가 없으면 출발지를 확정할 수 없다', async ({ page }) => {
  const query = '오작교검색결과없음E2E';
  await openRoom(page);
  await page.getByRole('button', { name: '내 위치 변경' }).click();
  await page.getByPlaceholder('내 위치 찾기 (장소 검색)...').fill(query);
  await expect.poll(() => page.evaluate(() => window.lastPlaceSearch)).toBe(query);
  await expect(page.getByText(/^선택된 주소:/)).toHaveCount(0);
  await page.getByRole('button', { name: '이 위치로 설정 완료하기' }).click();

await expect(
  page.locator('.lm-toast--error')
).toContainText('위치를 먼저 선택해 주세요.');

await expect(
  page.getByRole('heading', { name: '위치 설정' })
).toBeVisible();
  await page.getByRole('button', { name: '뒤로가기' }).click();
  await expect(page.getByText('출발지 설정 1/2', { exact: true })).toBeVisible();
});

for (const [scenario, message] of [
  ['추천 API 오류', '카카오 대중교통 경로 조회에 실패했습니다.'],
  ['이동 가능한 후보 없음', '모든 참가자가 대중교통으로 이동할 수 있는 서울 후보지를 찾지 못했습니다.'],
]) {
  test(`${scenario}에 대한 502 안내를 표시한다`, async ({ page }) => {
    await page.route(`**${transitPath}`, (route) => route.fulfill({ status: 502, json: { message } }));
    await prepareLocalOrigins(page);
    const pending = waitForApi(page, transitPath, 'POST');
    await calculate(page).click();
    expect((await pending).status()).toBe(502);
    await expect(page.getByRole('alert')).toHaveText(message);
    await expect(recommendations(page)).toHaveCount(0);
  });
}

test('빈 추천 응답이면 추천 카드 없이 계산 버튼이 복구된다', async ({ page }) => {
  test.info().annotations.push({ type: '미구현', description: '빈 추천 결과를 설명하는 안내 문구가 없습니다.' });
  await page.route(`**${transitPath}`, (route) => route.fulfill({ json: [] }));
  await prepareLocalOrigins(page);
  const pending = waitForApi(page, transitPath, 'POST');
  await calculate(page).click();
  expect((await pending).ok()).toBe(true);
  await expect(calculate(page)).toBeEnabled();
  await expect(recommendations(page)).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('추천 응답의 참가자별 이동시간을 표시하고 장소를 선택한다', async ({ page }) => {
    page.on('pageerror', (error) => {
    console.log('[브라우저 JS 오류]', error.message);
    console.log(error.stack);
  });

  page.on('console', (message) => {
    if (message.type() === 'error') {
      console.log('[브라우저 콘솔 오류]', message.text());
    }
  });
  await prepareLocalOrigins(page);
  await page.route(`**${transitPath}`, (route) => {
    const { members } = route.request().postDataJSON();
    return route.fulfill({ json: [{
      stationName: '테스트 추천 장소', lat: 37.55, lng: 127.0, averageMinutes: 34, timeSpreadMinutes: 8,
      memberTravelTimes: members.map(({ name }, index) => ({
        name, minutes: 30 + 2 * index, transfers: 1, walkingDistanceMeters: 120, walkingTimeMinutes: 3,
      })),
    }] });
  });
  const pending = waitForApi(page, transitPath, 'POST');
  await calculate(page).click();
  const response = await pending;
  const { members } = response.request().postDataJSON();
  expect(members).toHaveLength(2);
  for (const [index, { lat, lng }] of members.entries()) {
    expect({ lat, lng }).toEqual({ lat: origins[index % origins.length].lat, lng: origins[index % origins.length].lng });
  }
  const [point] = await response.json();
  await verifyRecommendation(page, point, members.map(({ name }) => name));
});
