// 写相机的授权：一次性令牌，绑定检查过的内容。

import { fail, hex } from './util.js';

/** 授权在这段时间内有效。 */
export const TTL = 120_000;

/** 只有这里登记过的对象才算授权；用过即删，所以一次确认只能执行一次。 */
const granted = new WeakMap();

export function spend(authorization, subject) {
  const known = granted.get(authorization);
  granted.delete(authorization);
  if (known === undefined || known !== subject) {
    fail('not-authorized', '确认的内容与将要执行的操作不同，请重新确认');
  }
}

/** 同一时刻最多一个待执行的操作；重新发起会使旧的作废。 */
export class Broker {
  #pending = null;

  /** 第一步：说明将要做什么，发出一次性令牌。 */
  issue(subject, now = performance.now()) {
    const token = hex(crypto.getRandomValues(new Uint8Array(8)));
    this.#pending = { token, subject, issued: now };
    return token;
  }

  /** 第二步：令牌与操作内容都一致才放行。无论成败，令牌都作废。 */
  confirm(token, subject, now = performance.now()) {
    const pending = this.#pending;
    this.#pending = null;
    if (!pending) fail('not-authorized', '没有等待确认的操作');
    if (now - pending.issued > TTL) fail('not-authorized', '确认已超时，请重新开始');
    if (pending.token !== token || pending.subject !== subject) {
      fail('not-authorized', '操作内容已经改变，请重新确认');
    }
    const authorization = Object.freeze({});
    granted.set(authorization, subject);
    return authorization;
  }

  cancel() {
    this.#pending = null;
  }
}
