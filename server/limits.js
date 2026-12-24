// 동시 실행 수, 방문자별 요청 수, 하루 전송량을 제한한다.
import { isIP } from 'node:net';

export function busyError() {
  return Object.assign(new Error('busy'), { code: 'busy' });
}

export function createLimiter(max, maxQueue) {
  let active = 0;
  const queue = [];
  return {
    max,
    get active() { return active; },
    get queued() { return queue.length; },
    acquire(signal) {
      if (active < max) {
        active++;
        return Promise.resolve();
      }
      if (queue.length >= maxQueue) return Promise.reject(busyError());
      return new Promise((resolve, reject) => {
        queue.push(resolve);
        // 떠난 사람의 순서를 남겨 두면 요청만 던지고 끊는 방법으로 줄을 채울 수 있다.
        signal?.addEventListener('abort', () => {
          const i = queue.indexOf(resolve);
          if (i < 0) return;
          queue.splice(i, 1);
          reject(Object.assign(new Error('aborted'), { code: 'aborted' }));
        }, { once: true });
      });
    },
    release() {
      const next = queue.shift();
      if (next) next();
      else active--;
    },
    /** 자리를 얻지 못하면 fn을 실행하지 않고, 얻었을 때만 돌려준다. */
    async run(fn, signal) {
      await this.acquire(signal);
      try {
        return await fn();
      } finally {
        this.release();
      }
    }
  };
}

/** IPv6 회선 하나는 주소를 거의 무한히 바꿔 쓸 수 있다. 회선에 나눠 주는 단위(/64)로 묶어서 센다. */
export function networkOf(ip) {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];
  if (isIP(ip) !== 6) return ip;
  const [head, tail] = ip.split('::').map((part) => (part ? part.split(':') : []));
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return `${groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':')}::/64`;
}

/**
 * Render는 Cloudflare 뒤에 있어 X-Forwarded-For의 마지막 주소가 요청마다 바뀌는 중간 서버다.
 * 그 값으로 세면 서로 다른 방문자가 한도를 나눠 쓰게 된다. Cloudflare가 넣는 실제 방문자 주소를 쓴다.
 * 방문자가 이 헤더를 직접 넣어 보내면 Cloudflare가 403으로 거절한다. 다른 곳에서는 누구나 지어낼 수 있어 믿지 않는다.
 */
const BEHIND_CLOUDFLARE = Boolean(process.env.RENDER) || process.env.NODE_ENV === 'test';
export const clientIp = (req) => networkOf(String((BEHIND_CLOUDFLARE && req.headers['cf-connecting-ip']) || req.ip || 'unknown'));

/** 방문자마다 정해진 시간 동안의 합계를 센다. 주소를 바꿔 가며 와도 기억할 목록이 끝없이 늘지 않는다. */
const MAX_TRACKED = 20000;
export function createTally(windowMs) {
  const entries = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of entries) if (now > entry.resetAt) entries.delete(key);
  }, 5 * 60 * 1000).unref();

  return (key) => {
    const now = Date.now();
    let entry = entries.get(key);
    if (!entry || now > entry.resetAt) {
      entries.delete(key);
      entries.set(key, (entry = { used: 0, resetAt: now + windowMs }));
      if (entries.size > MAX_TRACKED) entries.delete(entries.keys().next().value);
    }
    return entry;
  };
}

export function createRateLimit({ windowMs, max }) {
  const tally = createTally(windowMs);
  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test' && !req.headers['x-test-ratelimit']) return next();
    const hit = tally(clientIp(req));
    hit.used++;

    const retryAfter = Math.ceil((hit.resetAt - Date.now()) / 1000);
    res.set({ 'RateLimit-Limit': String(max), 'RateLimit-Remaining': String(Math.max(0, max - hit.used)), 'RateLimit-Reset': String(retryAfter) });
    if (hit.used <= max) return next();
    res.set('Retry-After', String(retryAfter));
    res.status(429).json({ code: 'rate_limited', error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.', retryAfter });
  };
}

/** 내보내는 양의 한도. 무료 서버는 한 달 전송량을 다 쓰면 월말까지 꺼지므로 하루에 몰아 쓰지 못하게 한다. */
export function createBudget({ windowMs, total, perVisitor }) {
  const tally = createTally(windowMs);
  const all = createTally(windowMs);
  const add = (entry, bytes) => { entry.used = Math.max(0, entry.used + bytes); };
  return {
    /** 받기 전에 크기만큼 미리 잡아 둔다. 남은 양이 모자라면 false. */
    take(visitor, bytes) {
      if (this.isEmpty(visitor) || all('').used + bytes > total || tally(visitor).used + bytes > perVisitor) return false;
      this.charge(visitor, bytes);
      return true;
    },
    /** 실제로 더 보낸 만큼 더하고, 음수면 돌려준다. */
    charge(visitor, bytes) {
      add(all(''), bytes);
      add(tally(visitor), bytes);
    },
    isEmpty: (visitor) => all('').used >= total || tally(visitor).used >= perVisitor,
    get used() { return all('').used; }
  };
}
