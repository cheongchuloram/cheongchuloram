import { randomUUID } from 'node:crypto';
import { test, expect as baseExpect } from '@playwright/test';
import {
  calculate, codeText, createRoom, enterCode, login, memberRow, setOrigin,
  transitPath, verifyRecommendation, waitForApi,
} from './ui.js';

// The room refreshes its member list every 15 seconds.
const expect = baseExpect.configure({ timeout: 20_000 });
test.setTimeout(120_000);

const accounts = ['A', 'B'].map((id) => ({
  email: process.env[`E2E_${id}_EMAIL`],
  password: process.env[`E2E_${id}_PASSWORD`],
  name: process.env[`E2E_${id}_NAME`],
}));
const required = [
  'VITE_KAKAO_MAP_KEY',
  ...['A', 'B'].flatMap((id) => ['EMAIL', 'PASSWORD', 'NAME'].map((field) => `E2E_${id}_${field}`)),
];

test.beforeAll(async () => {
  const missing = required.filter((name) => !process.env[name]?.trim());
  test.skip(missing.length > 0 || process.env.E2E_ISOLATED !== '1',
    `격리된 테스트 환경 필요 (E2E_ISOLATED=1). 미설정 변수: ${missing.join(', ')}`);
  expect(accounts[0].email.toLowerCase() !== accounts[1].email.toLowerCase(),
    '두 계정의 이메일은 서로 달라야 합니다.').toBe(true);
  expect(accounts[0].name !== accounts[1].name, '화면에서 두 참가자를 구분할 수 있어야 합니다.').toBe(true);
  const healthy = await fetch('http://127.0.0.1:18080/api/v1/health', {
    signal: AbortSignal.timeout(5000),
  }).then((response) => response.ok).catch(() => false);
  expect(healthy, 'localhost:18080 Spring Boot 상태 확인').toBe(true);
});

async function readDepartures(page, code) {
  return page.evaluate(async (roomCode) => {
    const session = JSON.parse(sessionStorage.getItem('ojakgyo_session'));
    const response = await fetch(`/api/rooms/${roomCode}/departures`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    });
    if (!response.ok) throw new Error(`출발지 조회 HTTP ${response.status}`);
    return response.json();
  }, code);
}

test('두 회원이 같은 방에 참여하고 각 출발지로 실제 추천을 받는다', async ({ browser, baseURL }, testInfo) => {
  const contexts = [];
  const pages = [];
  const events = [];
  let room;
  try {
    for (const id of ['A', 'B']) {
      const context = await browser.newContext({ baseURL });
      contexts.push(context);
      const page = await context.newPage();
      pages.push(page);
      page.on('response', (response) => {
        const url = new URL(response.url());
        if (url.origin === baseURL && url.pathname.startsWith('/api/')) {
          events.push(`${id} ${response.request().method()} ${url.pathname} ${response.status()}`);
        }
      });
      page.on('requestfailed', (request) => {
        const url = new URL(request.url());
        if (url.origin === baseURL && url.pathname.startsWith('/api/')) {
          events.push(`${id} ${request.method()} ${url.pathname} failed`);
        }
      });
      page.on('pageerror', () => events.push(`${id} uncaught browser error`));
    }
    const [a, b] = pages;

    await test.step('각 브라우저에서 로그인하고 홈을 확인한다', async () => {
      for (const [index, page] of pages.entries()) {
        // A locator error may include fill() arguments. Keep real credentials out of reports.
        await login(page, accounts[index]).catch(() => {
          throw new Error(`회원 ${index === 0 ? 'A' : 'B'} 로그인 또는 홈 진입 실패. API 상태 로그를 확인하세요.`);
        });
      }
    });
    await test.step('A가 생성한 방에 B가 참여하고 양쪽에서 참가자를 확인한다', async () => {
      room = await createRoom(a, `E2E ${randomUUID()}`);
      expect(room.roomCode).toMatch(/^\d{6}$/);
      await expect(codeText(a, room.roomCode)).toBeVisible();
      const pending = waitForApi(b, `/api/rooms/${room.roomCode}/join`, 'POST');
      await enterCode(b, room.roomCode);
      const joined = await pending;
      expect(joined.ok()).toBe(true);
      expect(await joined.json()).toMatchObject({ joined: true, roomId: room.roomId, roomCode: room.roomCode });
      await expect(codeText(b, room.roomCode)).toBeVisible();
      for (const page of pages) {
        for (const { name } of accounts) await expect(memberRow(page, name)).toBeVisible();
      }
    });

    let departures;
    await test.step('각자 다른 서울 출발지를 저장하고 서로의 위치가 유지되는지 확인한다', async () => {
      const addressA = await setOrigin(a, a.getByRole('button', { name: '내 위치 변경' }), '서울 시청역');
      await expect.poll(async () => (await readDepartures(a, room.roomCode)).map(({ address }) => address))
        .toContain(addressA);
      const before = (await readDepartures(a, room.roomCode)).find(({ address }) => address === addressA);
      const addressB = await setOrigin(b, b.getByRole('button', { name: '내 위치 변경' }), '서울 강남역');
      expect(addressB).not.toBe(addressA);
      await expect.poll(async () => (await readDepartures(a, room.roomCode)).map(({ address }) => address))
        .toEqual(expect.arrayContaining([addressA, addressB]));
      departures = await readDepartures(a, room.roomCode);
      expect(departures).toHaveLength(2);
      expect(new Set(departures.map(({ userId }) => userId)).size).toBe(2);
      expect(departures).toContainEqual(before);
      for (const page of pages) {
        await expect(page.getByText('출발지 설정 2/2', { exact: true })).toBeVisible();
        await expect(memberRow(page, accounts[0].name)).toContainText(addressA);
        await expect(memberRow(page, accounts[1].name)).toContainText(addressB);
      }
    });

    await test.step('추천 요청 좌표와 실제 응답, 이동시간, 장소 선택을 확인한다', async () => {
      const pending = waitForApi(a, transitPath, 'POST');
      await calculate(a).click();
      const response = await pending;
      const { members } = response.request().postDataJSON();
      expect(members).toHaveLength(2);
      expect(members.map(({ lat, lng }) => [lat, lng])).toEqual(expect.arrayContaining(
        departures.map(({ latitude, longitude }) => [latitude, longitude]),
      ));
      expect(response.ok(), `추천 API HTTP ${response.status()}`).toBe(true);
      const points = await response.json();
      expect(Array.isArray(points) && points.length > 0).toBe(true);
      await verifyRecommendation(a, points[0], accounts.map(({ name }) => name));
    });
  } catch (error) {
    for (const [index, page] of pages.entries()) {
      await testInfo.attach(`회원 ${index === 0 ? 'A' : 'B'} 화면`, {
        body: await page.screenshot({ mask: [page.locator('input')] }),
        contentType: 'image/png',
      }).catch(() => {});
    }
    throw error;
  } finally {
    await testInfo.attach('API 상태 로그', { body: events.join('\n'), contentType: 'text/plain' });
    if (room?.roomId) {
      await testInfo.attach('테스트 방 정리용 ID', {
        body: JSON.stringify({ roomId: room.roomId, roomCode: room.roomCode }),
        contentType: 'application/json',
      });
    }
    await Promise.all(contexts.map((context) => context.close()));
  }
});
