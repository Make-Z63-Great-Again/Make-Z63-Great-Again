// 内存里的假相机，规则取自 `client_framed.c`：请求号递增、E 前缀、单帧在途。
import assert from 'node:assert/strict';
import { afterEach } from 'node:test';
import { KIND, MAX_RX, MAX_TX, encode } from '../../assets/js/installer/core/sap1.js';
import { TIMING } from '../../assets/js/installer/core/session.js';
import { VIEW_BYTES } from '../../assets/js/installer/core/status.js';
import { bytesOf, concat, crc32, le32, put16, put32, sha256, sleep, textOf, u16, u32 } from '../../assets/js/installer/core/util.js';

TIMING.poll = 5;

/** 会占用任务记录的操作。 */
const JOBS = [0x13, 0x14, 0x15, 0x16, 0x17, 0x25, 0x26];
const all = new Set();

// 违反协议的断言发生在 `send` 里，会被会话当成断线；这里在每个测试结束时重新抛出。
afterEach(() => {
  const broken = [...all].map((c) => c.broken).find(Boolean);
  all.clear();
  if (broken) throw broken;
});

export class Camera {
  model = 'Z6III';
  firmware = 'Ver.02.01.00';
  cardReady = true;
  archive = 1;
  installed = '';
  storage = 2;
  /** 最近一个任务的操作码与结果。 */
  last = [0, 0xff];
  busy = false;
  files = new Map();
  /** 收到的每个请求：操作码与操作数。 */
  seen = [];
  checkCode = 0;
  /** 写任务的结局：回答 polls 次查询后结束；unplug 表示不发 FIN，直接拔线。 */
  job = { polls: 1, code: 0, phase: 10, touched: true, unplug: false };
  corruptUpload = false;
  gone = false;
  refuseRevert = false;
  dropRevert = false;
  broken = null;
  opens = 0;
  #out = [];
  #input = new Uint8Array();
  #nonce = new Uint8Array(8);
  #high = 0;
  #body = null;
  #running = null;
  #serial = 0;

  constructor(change = {}) {
    Object.assign(this, change, { job: { ...this.job, ...change.job } });
    all.add(this);
  }

  /** 收到过的写操作（刷写、安装与卸载），不含只读检查。 */
  get writes() {
    return this.seen.filter(([op, arg]) => op === 0x15 || op === 0x16 || (op === 0x17 && arg[0] < 7)).length;
  }

  /** 与 webserial.js 的 `openPort` 相同的形状。 */
  open = async () => {
    this.opens += 1;
    return this;
  };

  async close() {}

  async send(data) {
    if (this.gone) throw new Error('broken pipe');
    this.#input = concat(this.#input, data);
    try {
      while (await this.#step());
    } catch (e) {
      this.broken ??= e;
      throw e;
    }
  }

  async recv(wait) {
    if (!this.#out.length) {
      if (this.gone) throw new Error('broken pipe');
      await sleep(Math.min(wait, 2));
      return new Uint8Array();
    }
    // 故意切碎，检验增量解码。
    return Uint8Array.from(this.#out.splice(0, 50));
  }

  #reply(kind, code, id, body) {
    this.#out.push(...encode(kind, code, id, concat(le32(7), this.#nonce, body)));
  }

  #fin(id, code, op, phase, extra = []) {
    const job = JOBS.includes(op) && !(op === 0x16 && this.refuseRevert) ? this.#serial : 0;
    this.#reply(KIND.FIN, code, id, concat([op, phase, 0, 0], le32(0, job), extra));
  }

  #view(view) {
    const p = new Uint8Array(VIEW_BYTES[view]);
    if (view === 0) {
      p[3] = this.busy ? 7 : 0;
      p[18] = this.archive;
      [p[2], p[20]] = this.last;
      put32(p, 12, this.#serial);
      p[22] = this.storage << 4;
    } else if (view === 1) {
      p.set(bytesOf(this.installed), 160);
    } else if (view === 2) {
      p[30] = this.storage;
      p[3] = this.cardReady ? 4 : 0;
      if (this.firmware) {
        p[1] = 1;
        p.set(bytesOf(this.firmware), 8);
      }
    } else {
      p[3] = this.job.touched ? 2 : 0;
      put32(p, 4, this.#serial);
      p[14] = 7;
      [p[56], p[60], p[56 + 37]] = [1, 4, 1];
    }
    return concat([view], p);
  }

  #take(n) {
    const part = this.#input.slice(0, n);
    this.#input = this.#input.slice(n);
    return part;
  }

  async #step() {
    if (this.#body) {
      const { id, op, name, size } = this.#body;
      if (this.#input.length < size) return false;
      const data = this.#take(size);
      if (this.corruptUpload) data[0] ^= 1;
      const tail = new Uint8Array(32);
      tail.set([1, 1]);
      put32(tail, 8, size);
      this.files.set(name, data);
      this.#body = null;
      this.#fin(id, 0, op, 0, op === 0x13
        ? concat(tail, await sha256(data), bytesOf(name))
        : concat(tail, le32(crc32(data))));
      return true;
    }
    if (this.#input.length < 16) return false;
    const len = u16(this.#input, 6);
    assert.ok(len <= MAX_RX);
    if (this.#input.length < 16 + len) return false;
    const raw = this.#take(16 + len);
    assert.deepEqual([...raw.slice(0, 3)], [1, 0xf1, 1], '只接受请求帧');
    assert.equal(crc32(raw.subarray(16)), u32(raw, 8));
    const [op, id] = [raw[3], u16(raw, 4)];
    if (op === 1) {
      // 每次握手都开始新的会话，请求号重新计数。
      [this.#nonce, this.#high] = [raw.slice(20, 28), 0];
      const head = new Uint8Array(42);
      head[0] = 1;
      put16(head, 4, MAX_RX);
      put16(head, 6, MAX_TX);
      [head[8], head[10], head[11], head[12], head[13]] = [0x1e, 0xff, 0x01, 0x7c, 0x02];
      [head[40], head[41]] = [this.model.length, 5];
      this.#reply(KIND.FIN, 0, 0, concat(head, bytesOf(`${this.model}build`)));
      return true;
    }
    assert.deepEqual(raw.slice(16, 28), concat(le32(7), this.#nonce), 'E 前缀');
    const arg = raw.slice(28);
    this.seen.push([op, arg]);
    if (this.#running) {
      const run = this.#running;
      assert.equal(id, run.id, '任务期间的控制帧必须沿用同一请求号');
      assert.ok(op === 2 || op === 3, `任务期间出现操作 ${op}`);
      if (op === 3) {
        this.#reply(KIND.RESP, 2, id, arg);
        this.#running = null;
        this.#fin(id, 5, run.op, 3);
        return true;
      }
      this.#reply(KIND.RESP, 1, id, this.#view(arg[0]));
      run.polls -= 1;
      if (run.polls <= 0) {
        this.#running = null;
        this.last[1] = this.job.code === 0 ? 1 : 2;
        if (this.job.unplug) this.gone = true;
        else this.#fin(id, this.job.code, run.op, this.job.phase);
      }
      return true;
    }
    assert.ok(id > this.#high, '请求号必须递增');
    this.#high = id;
    if (op === 0x16 && this.dropRevert) {
      this.gone = true;
      return true;
    }
    if (op === 0x16 && this.refuseRevert) {
      this.#fin(id, 9, op, 0);
      return true;
    }
    if (JOBS.includes(op)) {
      this.#serial += 1;
      this.last = [op, 1];
    }
    if (op === 2) {
      this.#fin(id, 0, op, 0, this.#view(arg[0]));
    } else if (op === 0x13 || op === 0x25) {
      const size = u32(arg, 0);
      this.#body = { id, op, name: textOf(arg.subarray(op === 0x13 ? 36 : 4)), size };
      this.#reply(KIND.RESP, 4, id, concat([1, 1, 1, 0, 5, 0, 0, 0], le32(size, 0)));
    } else if (op === 0x26) {
      const data = this.files.get(textOf(arg));
      if (data) this.#fin(id, 0, op, 0, le32(data.length, crc32(data)));
      else this.#fin(id, 4, op, 0);
    } else if (op === 0x17 && arg[0] >= 7) {
      this.#reply(KIND.TEXT, 0, id, bytesOf('FLASH CHECK\r\n'));
      this.#fin(id, this.checkCode, op, 0);
    } else if (op === 0x14) {
      assert.ok(this.files.has(textOf(arg)));
      if (this.checkCode) this.#reply(KIND.TEXT, 0, id, bytesOf('ERR PLUGIN record preimage\r\n'));
      this.#fin(id, this.checkCode, op, 0);
    } else if (op >= 0x15 && op <= 0x17) {
      this.#reply(KIND.TEXT, 0, id, bytesOf('START\r\n'));
      this.#running = { id, op, polls: this.job.polls };
    } else {
      assert.fail(`未预期的操作 ${op}`);
    }
    return true;
  }
}

export const never = new AbortController().signal;
export const quiet = () => {};
