#!/usr/bin/env node
// WebSocket 동시접속 테스트
// 백엔드 켜고 frontend 폴더에서 npm run check:ws (Node 22 이상)
// 옵션: --clients 6 --churn 30 --report result.md

import { writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";

const args = parseArgs(process.argv.slice(2));
const WS_URL = args.url ?? process.env.WS_URL ?? "ws://localhost:8080/ws/rooms";
const CLIENTS = clamp(Number(args.clients ?? 5), 3, 6); // 색상이 6개라 최대 6명
const CHURN = Math.max(5, Number(args.churn ?? 20));
const SYNC_LIMIT_MS = Number(args["sync-limit"] ?? 1000); // 반영 시간 기준(ms)
const WAIT_MS = Number(args.timeout ?? 5000);
const REPORT = args.report;

// 서울 좌표
const SEOUL_POINTS = [
  { lat: 37.4979, lng: 127.0276, address: "서울 강남구 강남역" },
  { lat: 37.5571, lng: 126.9245, address: "서울 마포구 홍대입구역" },
  { lat: 37.5547, lng: 126.9707, address: "서울 중구 서울역" },
  { lat: 37.5133, lng: 127.1001, address: "서울 송파구 잠실역" },
  { lat: 37.6542, lng: 127.0568, address: "서울 노원구 노원역" },
  { lat: 37.5216, lng: 126.9242, address: "서울 영등포구 여의도역" },
];
const BUSAN = { lat: 35.1796, lng: 129.0756, address: "부산 (서울 밖)" };

if (typeof globalThis.WebSocket !== "function") {
  console.error("이 스크립트는 Node 22 이상이 필요합니다. `node -v`로 버전을 확인해 주세요.");
  process.exit(2);
}

const RUN = Date.now().toString(36);
const results = [];

class Client {
  constructor(name, roomId, userId, nickname = name) {
    this.name = name;
    this.roomId = roomId;
    this.userId = userId;
    this.nickname = nickname;
    this.snapshots = [];
    this.errors = [];
    this.pongs = 0;
    this.closed = null;
    this.waiters = [];
  }

  connect() {
    const url =
      `${WS_URL}?roomId=${encodeURIComponent(this.roomId)}` +
      `&userId=${encodeURIComponent(this.userId)}` +
      `&nickname=${encodeURIComponent(this.nickname)}`;
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      this.ws = ws;
      const timer = setTimeout(() => reject(new Error(`${this.name}: 연결 시간 초과`)), WAIT_MS);
      ws.addEventListener("open", () => {
        clearTimeout(timer);
        resolve(this);
      });
      ws.addEventListener("error", () => {
        clearTimeout(timer);
        reject(new Error(`${this.name}: 연결 실패 (${WS_URL}) - 백엔드가 켜져 있는지 확인해 주세요.`));
      });
      ws.addEventListener("message", (event) => this.onMessage(event.data));
      ws.addEventListener("close", (event) => {
        this.closed = { code: event.code, reason: event.reason };
        this.notify();
      });
    });
  }

  onMessage(raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const at = performance.now();
    if (msg.type === "SNAPSHOT") this.snapshots.push({ at, members: msg.members ?? [] });
    else if (msg.type === "ERROR") this.errors.push({ at, message: msg.message });
    else if (msg.type === "PONG") this.pongs += 1;
    this.notify();
  }

  notify() {
    this.waiters = this.waiters.filter((w) => !w());
  }

  get members() {
    return this.snapshots.at(-1)?.members ?? [];
  }

  send(obj) {
    this.ws.send(JSON.stringify(obj));
  }

  // 조건 만족할 때까지 대기
  waitFor(predicate, label) {
    return new Promise((resolve, reject) => {
      const check = () => {
        if (predicate(this)) {
          clearTimeout(timer);
          resolve(performance.now());
          return true;
        }
        return false;
      };
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w !== check);
        reject(new Error(`${this.name}: ${WAIT_MS}ms 안에 "${label}" 상태가 되지 않음 (현재 ${describe(this.members)})`));
      }, WAIT_MS);
      if (!check()) this.waiters.push(check);
    });
  }

  close() {
    if (this.ws && this.ws.readyState <= 1) this.ws.close();
    return this.waitFor((c) => c.closed !== null, "연결 종료");
  }
}

async function scenario(name, fn) {
  const startedAt = performance.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true, ms: Math.round(performance.now() - startedAt), detail: detail ?? "" });
    console.log(`  [PASS] ${name}${detail ? ` - ${detail}` : ""}`);
  } catch (error) {
    results.push({ name, ok: false, ms: Math.round(performance.now() - startedAt), detail: error.message });
    console.log(`  [FAIL] ${name} - ${error.message}`);
  }
}

async function main() {
  console.log(`\n[WebSocket 동시접속 테스트] ${WS_URL}`);
  console.log(`  동시 접속 ${CLIENTS}명, 접속/해제 반복 ${CHURN}회, 반영 기준 ${SYNC_LIMIT_MS}ms\n`);

  // 서버 꺼져 있으면 중단
  try {
    const ping = new Client("preflight", `check-${RUN}-p`, `pf${RUN}`);
    await ping.connect();
    await ping.close();
  } catch (error) {
    console.error(`  서버에 연결할 수 없습니다: ${error.message}`);
    console.error("  백엔드(ccer)를 먼저 실행해 주세요. 예: ccer\\run-local.ps1\n");
    process.exit(2);
  }

  const roomA = `check-${RUN}-a`;
  const roomB = `check-${RUN}-b`;
  const roomC = `check-${RUN}-c`;
  let clients = [];

  // 1. 동시 입장
  await scenario(`${CLIENTS}명 동시 입장 후 모두 같은 참여자 목록`, async () => {
    clients = Array.from({ length: CLIENTS }, (_, i) => new Client(`user${i + 1}`, roomA, `u${RUN}${i + 1}`));
    const startedAt = performance.now();
    await Promise.all(clients.map((c) => c.connect()));
    const doneAt = await Promise.all(
      clients.map((c) => c.waitFor((x) => x.members.length === CLIENTS, `${CLIENTS}명`)),
    );
    const expected = ids(clients);
    for (const c of clients) {
      assertEqual(ids(c.members), expected, `${c.name}의 참여자 목록`);
    }
    const hosts = clients[0].members.filter((m) => m.isHost);
    assert(hosts.length === 1, `방장이 정확히 1명이어야 하는데 ${hosts.length}명`);
    const colors = new Set(clients[0].members.map((m) => m.color));
    assert(colors.size === CLIENTS, `참여자 색상이 겹침 (${colors.size}/${CLIENTS})`);
    return `전원 동기화 ${Math.round(Math.max(...doneAt) - startedAt)}ms, 방장 ${hosts[0].nickname}`;
  });

  // 2. PING/PONG
  await scenario("PING/PONG", async () => {
    const c = clients[0];
    const before = c.pongs;
    c.send({ type: "PING" });
    await c.waitFor((x) => x.pongs > before, "PONG 수신");
  });

  // 3. 한 명의 출발지 변경이 모두에게 반영
  await scenario("출발지 변경이 다른 참여자 모두에게 반영", async () => {
    const sender = clients[1];
    const point = SEOUL_POINTS[0];
    const sentAt = performance.now();
    sender.send({ type: "ORIGIN_UPDATE", ...point });
    const times = await Promise.all(
      clients.map((c) =>
        c.waitFor((x) => {
          const m = x.members.find((mm) => mm.userId === sender.userId);
          return m?.hasOrigin && m.lat === point.lat && m.lng === point.lng;
        }, `${sender.name} 출발지 반영`),
      ),
    );
    const maxMs = Math.round(Math.max(...times) - sentAt);
    assert(maxMs <= SYNC_LIMIT_MS, `반영까지 ${maxMs}ms로 기준 ${SYNC_LIMIT_MS}ms 초과`);
    return `최대 ${maxMs}ms`;
  });

  // 4. 동시에 출발지 변경해도 누락 없음
  await scenario("전원이 동시에 출발지를 바꿔도 누락 없음", async () => {
    clients.forEach((c, i) => c.send({ type: "ORIGIN_UPDATE", ...SEOUL_POINTS[i % SEOUL_POINTS.length] }));
    await Promise.all(
      clients.map((c) =>
        c.waitFor(
          (x) =>
            clients.every((owner, i) => {
              const m = x.members.find((mm) => mm.userId === owner.userId);
              return m?.lat === SEOUL_POINTS[i % SEOUL_POINTS.length].lat;
            }),
          "전원 출발지 반영",
        ),
      ),
    );
    return `${CLIENTS}명 모두 일치`;
  });

  // 5. 서울 밖 좌표 거부
  await scenario("서울 밖 출발지는 거부되고 목록은 그대로", async () => {
    const sender = clients[2];
    const before = sender.errors.length;
    const snapshotCounts = clients.map((c) => c.snapshots.length);
    sender.send({ type: "ORIGIN_UPDATE", ...BUSAN });
    await sender.waitFor((x) => x.errors.length > before, "ERROR 수신");
    await sleep(300);
    clients.forEach((c, i) =>
      assert(c.snapshots.length === snapshotCounts[i], `${c.name}에게 불필요한 목록 갱신이 전송됨`),
    );
    const m = clients[0].members.find((mm) => mm.userId === sender.userId);
    assert(m.lat !== BUSAN.lat, "서울 밖 좌표가 저장됨");
    return `오류 메시지: "${sender.errors.at(-1).message}"`;
  });

  // 6. 같은 사용자 탭 여러 개
  let extraTab;
  await scenario("같은 사용자가 탭 2개로 접속해도 1명으로 표시", async () => {
    const owner = clients[2];
    extraTab = new Client(`${owner.name}-tab2`, roomA, owner.userId, owner.nickname);
    await extraTab.connect();
    await extraTab.waitFor((x) => x.members.length > 0, "목록 수신");
    assert(extraTab.members.length === CLIENTS, `참여자 수가 ${extraTab.members.length}명 (기대 ${CLIENTS}명)`);
  });

  await scenario("탭 하나를 닫아도 그 사용자는 방에 남아 있음", async () => {
    const owner = clients[2];
    await extraTab.close();
    await sleep(300);
    const m = clients[0].members.find((mm) => mm.userId === owner.userId);
    assert(m, `${owner.name}이(가) 목록에서 사라짐`);
    assert(clients[0].members.length === CLIENTS, `참여자 수가 ${clients[0].members.length}명`);
  });

  // 7. 나가기(LEAVE)
  await scenario("나가기(LEAVE)가 남은 참여자 모두에게 반영", async () => {
    const leaver = clients[3];
    const others = clients.filter((c) => c !== leaver);
    const sentAt = performance.now();
    leaver.send({ type: "LEAVE" });
    const times = await Promise.all(
      others.map((c) => c.waitFor((x) => !x.members.some((m) => m.userId === leaver.userId), `${leaver.name} 제거`)),
    );
    await leaver.waitFor((x) => x.closed !== null, "연결 종료");
    clients = others;
    const maxMs = Math.round(Math.max(...times) - sentAt);
    assert(maxMs <= SYNC_LIMIT_MS, `반영까지 ${maxMs}ms로 기준 ${SYNC_LIMIT_MS}ms 초과`);
    return `최대 ${maxMs}ms`;
  });

  // 8. 방장 나가면 위임
  await scenario("방장이 브라우저를 닫으면 남은 사람 중 1명이 방장", async () => {
    const host = clients.find((c) => c.members.find((m) => m.userId === c.userId)?.isHost);
    assert(host, "현재 방장을 찾지 못함");
    const others = clients.filter((c) => c !== host);
    await host.close();
    await Promise.all(
      others.map((c) =>
        c.waitFor(
          (x) => !x.members.some((m) => m.userId === host.userId) && x.members.filter((m) => m.isHost).length === 1,
          "새 방장 1명",
        ),
      ),
    );
    clients = others;
    const newHost = clients[0].members.find((m) => m.isHost);
    for (const c of clients) {
      assert(c.members.find((m) => m.isHost)?.userId === newHost.userId, `${c.name} 화면의 방장이 다름`);
    }
    return `새 방장 ${newHost.nickname}`;
  });

  // 9. 방 분리
  await scenario("다른 방 참여자는 섞이지 않음", async () => {
    const outsider = new Client("outsider", roomB, `o${RUN}`);
    const before = clients.map((c) => c.members.length);
    await outsider.connect();
    await outsider.waitFor((x) => x.members.length === 1, "1명");
    await sleep(300);
    clients.forEach((c, i) => assert(c.members.length === before[i], `${c.name} 목록에 다른 방 사람이 보임`));
    await outsider.close();
  });

  // 10. 잘못된 파라미터 거부
  await scenario("잘못된 방 ID 접속은 거부", async () => {
    const bad = new Client("bad", "bad id!", `b${RUN}`);
    try {
      await bad.connect();
    } catch {
      return "연결 단계에서 거부";
    }
    await bad.waitFor((x) => x.closed !== null, "서버가 연결 종료");
    assert(bad.closed.code === 1008, `종료 코드 ${bad.closed.code} (기대 1008)`);
    return "종료 코드 1008";
  });

  // 11. 여러 명 접속/해제 후 남는 사람 없는지
  await scenario(`${CHURN}개 연결 동시 접속·해제 후 유령 참여자 없음`, async () => {
    const burst = Array.from({ length: CHURN }, (_, i) => new Client(`churn${i + 1}`, roomC, `c${RUN}${i + 1}`));
    await Promise.all(burst.map((c) => c.connect()));
    await Promise.all(burst.map((c) => c.waitFor((x) => x.members.length === CHURN, `${CHURN}명`)));
    await Promise.all(burst.map((c) => c.close()));
    await sleep(500);
    const probe = new Client("probe", roomC, `p${RUN}`);
    await probe.connect();
    await probe.waitFor((x) => x.members.length > 0, "목록 수신");
    const ghosts = probe.members.filter((m) => m.userId !== probe.userId);
    await probe.close();
    assert(ghosts.length === 0, `남아 있는 참여자 ${ghosts.length}명: ${describe(ghosts)}`);
    return `${CHURN}명 접속 확인 후 전원 정리됨`;
  });

  // 정리
  await Promise.all(clients.map((c) => c.close().catch(() => {})));

  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  console.log(`\n결과: ${passed}/${results.length} 통과${failed ? `, ${failed}개 실패` : ""}\n`);

  if (REPORT) {
    writeFileSync(REPORT, toMarkdown(passed), "utf8");
    console.log(`결과를 ${REPORT}에 저장했습니다.\n`);
  }
  process.exit(failed ? 1 : 0);
}

function toMarkdown(passed) {
  const lines = [
    "## WebSocket 동시접속 테스트 결과",
    "",
    `- 일시: ${new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}`,
    `- 대상: \`${WS_URL}\``,
    `- 조건: 동시 접속 ${CLIENTS}명, 접속/해제 반복 ${CHURN}회, 반영 기준 ${SYNC_LIMIT_MS}ms`,
    `- 결과: **${passed}/${results.length} 통과**`,
    "",
    "| # | 항목 | 결과 | 소요(ms) | 비고 |",
    "|---|---|---|---|---|",
    ...results.map(
      (r, i) => `| ${i + 1} | ${r.name} | ${r.ok ? "통과" : "실패"} | ${r.ms} | ${String(r.detail).replace(/\|/g, "\\|")} |`,
    ),
    "",
  ];
  return lines.join("\n");
}

function parseArgs(list) {
  const out = {};
  for (let i = 0; i < list.length; i += 1) {
    if (!list[i].startsWith("--")) continue;
    const key = list[i].slice(2);
    const next = list[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

function ids(list) {
  return list.map((x) => x.userId).sort();
}

function describe(members) {
  return `[${members.map((m) => m.nickname ?? m.userId).join(", ")}]`;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertEqual(actual, expected, label) {
  assert(JSON.stringify(actual) === JSON.stringify(expected), `${label}이(가) 다름: ${actual} / ${expected}`);
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(n) ? n : min));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
