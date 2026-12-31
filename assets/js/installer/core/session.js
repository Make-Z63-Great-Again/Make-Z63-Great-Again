// 与相机的一次 SAP1 会话。
//
// 出厂的 SAPP 没有文本外壳，端口打开后直接等待 HELLO；先发 `api 1` 会让链路进入
// FAULT。任务运行时，STATUS 与 CANCEL 必须沿用该任务的请求号，换新号会得到 BUSY。
//
// 传输对象：`send(bytes)`，以及 `recv(ms)`——最多等这么久，没有数据返回空数组，断开则抛错。
// 会写 Flash 的 `runJob` 只应由 flash.js 在门禁之后调用。

import { Decoder, EPOCH, KIND, OP, RESP, RESULT } from './sap1.js';
import * as sap1 from './sap1.js';
import { VIEW, installedName, parseFlashView, parseInfo, parseSummary } from './status.js';
import { M6Error, bytesOf, crc32, fail, le32, same, sha256, textOf } from './util.js';

/** 毫秒。测试会调小。 */
export const TIMING = {
  reply: 20_000,
  /** 任务运行时查询进度的间隔。 */
  poll: 500,
  /** 任务期间相机这么久不回应，就视为失联。 */
  silence: 60_000,
  hash: 300_000,
  check: 900_000,
  store: 120_000,
};

/** 连接断开、超时或收到无效数据：不知道相机做到了哪一步。 */
export const LOST = 'link-lost';
const CHUNK = 64 * 1024;
const now = () => performance.now();

const lost = (e) => new M6Error(LOST, `与相机的连接已断开：${e?.message ?? e}`);
const unexpected = () => new M6Error('protocol', '相机的应答与请求不符');
const mismatch = () => new M6Error('upload-mismatch', '相机收到的文件与原文件不同，没有开始刷写');

function checked(fin) {
  if (!fin.ok) {
    fail(
      fin.code === RESULT.CANCELLED ? 'cancelled' : 'camera-refused',
      `${sap1.resultText(fin.code)}，内部代码 ${fin.detail}`,
    );
  }
  return fin;
}

function viewBody(view, data) {
  if (data[0] !== view) throw unexpected();
  return data.subarray(1);
}

/** 相机文字输出里最后一条错误。 */
const lastError = (said) => said.split(/\r?\n/).filter((l) => l.startsWith('ERR')).pop() ?? '';

export class Session {
  #link;
  #decoder = new Decoder();
  #lastId = 0;

  static async connect(link, nonce = crypto.getRandomValues(new Uint8Array(8))) {
    nonce[0] |= 1;
    const session = new Session();
    session.#link = link;
    await session.#send(sap1.hello(nonce));
    const frame = await session.#read(now() + TIMING.reply);
    if (!frame) fail(LOST, '相机没有应答，请重新插拔数据线后再试');
    session.hello = sap1.parseHello(frame, nonce);
    return session;
  }

  summary = async () => parseSummary(await this.#view(VIEW.SUMMARY));
  info = async () => parseInfo(await this.#view(VIEW.INFO));
  flashView = async () => parseFlashView(await this.#view(VIEW.FLASH));
  /** 存档里记录的插件文件名；只在相机报告有存档时才有意义。 */
  installed = async () => installedName(await this.#view(VIEW.HISTORY));

  async #view(view) {
    const id = await this.#start(OP.STATUS, new Uint8Array([view]));
    const { fin } = await this.#finish(id, OP.STATUS, TIMING.reply);
    return viewBody(view, checked(fin).extra);
  }

  /** 卡上文件的大小与 CRC-32；文件不存在或读不出时返回 `null`。 */
  async cardHash(name) {
    const id = await this.#start(OP.CARD_HASH, bytesOf(name));
    return sap1.finCardHash((await this.#finish(id, OP.CARD_HASH, TIMING.hash)).fin);
  }

  /** 把文件送到相机里的卡（覆盖同名文件），并核对相机收到的长度与 CRC-32。 */
  async upload(name, data, signal, event) {
    const fin = await this.#sendFile(OP.CARD_PUSH, sap1.pushOperand(name, data.length), data, signal, event);
    const got = sap1.finUpload(fin);
    if (got?.bytes !== data.length || got.crc32 !== crc32(data)) throw mismatch();
  }

  /** 把插件送到相机里的卡（覆盖同名文件），并核对相机算出的 SHA-256。 */
  async uploadPlugin(name, data, signal, event) {
    const sha = await sha256(data);
    const operand = sap1.pluginOperand(name, data.length, sha);
    const got = sap1.finPlugin(await this.#sendFile(OP.PATCH_UPLOAD, operand, data, signal, event));
    if (got?.bytes !== data.length || !same(got.sha, sha) || got.name.toLowerCase() !== name.toLowerCase()) {
      throw mismatch();
    }
  }

  async #sendFile(op, operand, data, signal, event) {
    const id = await this.#start(op, operand);
    for (;;) {
      const frame = await this.#frame(id, now() + TIMING.reply);
      if (frame.kind === KIND.RESP && frame.code === RESP.READY_STREAM) {
        sap1.readyUpload(frame.payload, data.length);
        break;
      }
      if (frame.kind === KIND.FIN) {
        checked(sap1.parseFin(frame.code, frame.payload));
        fail('protocol', '相机没有接收文件就结束了');
      }
      if (frame.kind !== KIND.TEXT) throw unexpected();
      event({ text: textOf(frame.payload) });
    }
    for (let at = 0; at < data.length; ) {
      // 正文里没有取消帧，只能断开；相机会丢弃没传完的文件。
      if (signal?.aborted) fail('cancelled', '已停止传输，请重新连接相机');
      const part = data.subarray(at, at + CHUNK);
      await this.#send(part);
      at += part.length;
      event({ sent: at });
    }
    return checked((await this.#finish(id, op, TIMING.store)).fin);
  }

  /** 相机端只读检查。 */
  async flashCheck(target) {
    const id = await this.#start(OP.FLASH, sap1.flashOperand(target, false));
    return (await this.#finish(id, OP.FLASH, TIMING.check)).fin;
  }

  /** 相机端只读检查插件：每一处改动的原内容都必须相符。同时返回相机给出的错误文字。 */
  async pluginCheck(name) {
    const id = await this.#start(OP.PATCH_CHECK, bytesOf(name));
    const { fin, said } = await this.#finish(id, OP.PATCH_CHECK, TIMING.check);
    return { fin, said: lastError(said) };
  }

  /**
   * 发起会写 Flash 的任务并跟踪到结束。`job` 是 `{flash: 'eg'|'li'|'both'}`、
   * `{apply: 文件名}` 或 `{revert: true}`。
   *
   * 返回 `{fin}` 或 `{sent, error}`。`sent` 为假说明请求没有发出；为真时调用方必须
   * 当作「可能已写入」，不得重发。
   */
  async runJob(job, signal, event) {
    const [op, operand] = job.flash
      ? [OP.FLASH, sap1.flashOperand(job.flash, true)]
      : job.apply
        ? [OP.PATCH_APPLY, bytesOf(job.apply)]
        : [OP.REVERT, new Uint8Array()];
    try {
      this.#supported(op);
    } catch (error) {
      return { sent: false, error };
    }
    try {
      const id = await this.#start(op, operand);
      return { fin: await this.#follow(id, op, signal, event) };
    } catch (error) {
      return { sent: true, error };
    }
  }

  async #follow(id, op, signal, event) {
    let job = null;
    let askedCancel = false;
    // 同一时刻只允许一个控制帧在途。
    let waiting = false;
    let pollAt = now() + TIMING.poll;
    let heard = now();
    for (;;) {
      if (!waiting && now() >= pollAt) {
        if (job !== null && signal?.aborted && !askedCancel) {
          askedCancel = true;
          await this.#write(OP.CANCEL, id, le32(job));
        } else {
          await this.#write(OP.STATUS, id, new Uint8Array([VIEW.FLASH]));
        }
        waiting = true;
      }
      const raw = await this.#read(waiting ? now() + TIMING.poll : pollAt);
      if (!raw) {
        if (now() - heard > TIMING.silence) fail(LOST, '相机很久没有回应');
        continue;
      }
      heard = now();
      // 任务恰好在查询途中结束时，查询会以同一请求号被 STALE 拒绝；先等 FIN。
      const frame = this.#unwrap(raw);
      if (frame.id !== id) throw unexpected();
      if (frame.kind === KIND.FIN) {
        const fin = sap1.parseFin(frame.code, frame.payload);
        if (fin.op !== op) throw unexpected();
        // 还在途的查询会得到一个迟到的拒绝，读掉它，免得混进下一次请求。
        if (waiting) await this.#read(now() + TIMING.poll);
        return fin;
      }
      if (frame.kind === KIND.TEXT) {
        event({ text: textOf(frame.payload) });
      } else if (frame.kind === KIND.RESP && frame.code === RESP.STATE) {
        const view = parseFlashView(viewBody(VIEW.FLASH, frame.payload));
        job = view.job;
        event({ view });
        [waiting, pollAt] = [false, now() + TIMING.poll];
      } else if (
        frame.kind === KIND.RESP &&
        (frame.code === RESP.CANCEL_REQUESTED || frame.code === RESP.CONTROL_REJECT)
      ) {
        [waiting, pollAt] = [false, now() + TIMING.poll];
      } else {
        // CHALLENGE 只出现在本页面从不发起的 SCRATCH 试验里，不会替用户作答。
        throw unexpected();
      }
    }
  }

  #supported(op) {
    if (!this.hello.supports(op)) {
      fail('unsupported', `相机上的 SAPP 不支持所需操作（0x${op.toString(16).padStart(2, '0')}）`);
    }
  }

  async #start(op, operand) {
    this.#supported(op);
    // 请求号只能递增；用完 65535 个需要重新连接。
    if (this.#lastId >= 0xffff) fail(LOST, '请重新连接相机');
    this.#lastId += 1;
    const id = this.#lastId;
    await this.#write(op, id, operand);
    return id;
  }

  #write = (op, id, operand) => this.#send(sap1.request(op, id, this.hello.epoch, operand));

  async #send(data) {
    try {
      await this.#link.send(data);
    } catch (e) {
      throw lost(e);
    }
  }

  /** 等待某个请求的 FIN，收集途中的文字输出。 */
  async #finish(id, op, limit) {
    const deadline = now() + limit;
    let said = '';
    for (;;) {
      const frame = await this.#frame(id, deadline);
      if (frame.kind === KIND.TEXT) {
        said += textOf(frame.payload);
      } else if (frame.kind === KIND.FIN) {
        const fin = sap1.parseFin(frame.code, frame.payload);
        if (fin.op !== op) throw unexpected();
        return { fin, said };
      } else {
        throw unexpected();
      }
    }
  }

  async #frame(id, deadline) {
    const raw = await this.#read(deadline);
    if (!raw) fail(LOST, '等待相机应答超时');
    const frame = this.#unwrap(raw);
    if (frame.id !== id) throw unexpected();
    return frame;
  }

  /** 核对并去掉 E 前缀。 */
  #unwrap(frame) {
    if (!same(frame.payload.subarray(0, EPOCH), this.hello.epoch)) {
      fail(LOST, '相机已开始新的会话，请重新连接');
    }
    return { ...frame, payload: frame.payload.slice(EPOCH) };
  }

  async #read(deadline) {
    for (;;) {
      const frame = this.#decoder.frame();
      if (frame) return frame;
      const left = deadline - now();
      if (left <= 0) return null;
      let got;
      try {
        got = await this.#link.recv(left);
      } catch (e) {
        throw lost(e);
      }
      this.#decoder.push(got);
    }
  }
}
