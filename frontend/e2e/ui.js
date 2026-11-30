import { expect } from '@playwright/test';

export const transitPath = '/api/v1/transit/meeting-points';
export const recommendations = (page) => page.getByRole('region', { name: '이동 시간 편차가 적은 장소' });
export const calculate = (page) => page.getByRole('button', { name: '공평한 장소 계산하기' });
export const codeText = (page, code) => page.getByText(new RegExp(`^참여코드:\\s*${code}$`));
export const memberRow = (page, name) => page.getByRole('listitem').filter({
  has: page.locator('.rc-member-display-name').filter({
    hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: \\(.*\\))*$`),
  }),
});

export function waitForApi(page, path, method) {
  return page.waitForResponse((response) =>
    new URL(response.url()).pathname === path && response.request().method() === method);
}

export async function login(page, account) {
  await page.goto('/');
  await page.getByPlaceholder('이메일을 입력하세요').fill(account.email);
  await page.getByPlaceholder('비밀번호를 입력하세요').fill(account.password);
  const pending = waitForApi(page, '/api/auth/login', 'POST');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  expect((await pending).ok(), '로그인 API 성공').toBe(true);
  await expect(page.getByRole('heading', { name: '모임방 참여하기' })).toBeVisible();
}

export async function createRoom(page, title) {
  await page.getByLabel(/방 제목/).fill(title);
  const pending = waitForApi(page, '/api/rooms', 'POST');
  await page.getByRole('button', { name: '새로운 모임 생성하기' }).click();
  const response = await pending;
  expect(response.ok()).toBe(true);
  return response.json();
}

export async function enterCode(page, code) {
  for (let index = 0; index < code.length; index++) {
    await page.getByLabel(`초대 코드 ${index + 1}번째 숫자`).fill(code[index]);
  }
  await page.getByRole('button', { name: '코드로 입장하기' }).click();
}

export async function setOrigin(page, button, query) {
  await button.click();
  await page.getByPlaceholder('내 위치 찾기 (장소 검색)...').fill(query);
  const selected = page.getByText(/^선택된 주소: 서울/);
  await expect(selected).toBeVisible();
  const address = (await selected.innerText()).replace('선택된 주소: ', '');
  await page.getByRole('button', { name: '이 위치로 설정 완료하기' }).click();
  await expect(selected).toBeHidden();
  return address;
}

export async function verifyRecommendation(page, point, names) {
  const region = recommendations(page);
  const result = region.getByRole('button', {
    name: point.stationName,
  });

  await expect(result.first()).toBeVisible();

  expect(
    point.memberTravelTimes.map(({ name }) => name).sort()
  ).toEqual([...names].sort());

  for (const { name, minutes } of point.memberTravelTimes) {
    expect(Number.isFinite(minutes) && minutes >= 0).toBe(true);

    await expect(result.first()).toContainText(
      `${name} ${minutes}분`
    );
  }
  await result.first().click();

  await expect(result.first()).toHaveAttribute(
    'aria-pressed',
    'true'
  );
}