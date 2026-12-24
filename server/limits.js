// 동시 실행 수와 방문자별 요청 수를 제한한다.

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
    acquire() {
      if (active < max) {
        active++;
        return Promise.resolve();
      }
      if (queue.length >= maxQueue) return Promise.reject(busyError());
      return new Promise((resolve) => queue.push(resolve));
    },
    release() {
      const next = queue.shift();
      if (next) next();
      else active--;
    },
    /** 자리를 얻지 못하면 fn을 실행하지 않고, 얻었을 때만 돌려준다. */
    async run(fn) {
      await this.acquire();
      try {
        return await fn();
      } finally {
        this.release();
      }
    }
  };
}

/**
 * Render는 Cloudflare 뒤에 있어 X-Forwarded-For의 마지막 주소가 요청마다 바뀌는 중간 서버다.
 * 그 값으로 세면 서로 다른 방문자가 한도를 나눠 쓰게 된다. Cloudflare가 넣는 실제 방문자 주소를 쓴다.
 */
export const clientIp = (req) => String(req.headers['cf-connecting-ip'] || req.ip || 'unknown');

export function createRateLimit({ windowMs, max }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [ip, hit] of hits) if (now > hit.resetAt) hits.delete(ip);
  }, 5 * 60 * 1000).unref();

  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test' && !req.headers['x-test-ratelimit']) return next();
    const now = Date.now();
    const ip = clientIp(req);
    let hit = hits.get(ip);
    if (!hit || now > hit.resetAt) hits.set(ip, (hit = { count: 0, resetAt: now + windowMs }));
    hit.count++;

    const retryAfter = Math.ceil((hit.resetAt - now) / 1000);
    res.set({ 'RateLimit-Limit': String(max), 'RateLimit-Remaining': String(Math.max(0, max - hit.count)), 'RateLimit-Reset': String(retryAfter) });
    if (hit.count <= max) return next();
    res.set('Retry-After', String(retryAfter));
    res.status(429).json({ code: 'rate_limited', error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.', retryAfter });
  };
}
