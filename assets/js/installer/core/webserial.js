// 用 Web Serial 连接运行 SAPP 的相机。只认 SAPP 的 USB 编号，不碰其他串口设备。

import { M6Error, fail, sleep } from './util.js';

const ID = { usbVendorId: 0x1209, usbProductId: 0x0001 };
/** 发不出去就当作断线，免得一直等。 */
const SEND_LIMIT = 30_000;

export const supported = () => 'serial' in navigator;

/** 已经允许访问、而且正接着的相机。 */
export async function ports() {
  if (!supported()) return [];
  return (await navigator.serial.getPorts()).filter((port) => {
    const { usbVendorId, usbProductId } = port.getInfo();
    return usbVendorId === ID.usbVendorId && usbProductId === ID.usbProductId;
  });
}

/** 请用户在浏览器的窗口里选相机，只能在点击之后调用。没有选时返回 `null`。 */
export async function ask() {
  if (!supported()) fail('unsupported', '这个浏览器不能连接相机，请用电脑版 Chrome 或 Edge');
  try {
    return await navigator.serial.requestPort({ filters: [ID] });
  } catch (e) {
    if (e.name === 'NotFoundError') return null;
    throw new M6Error('serial', `没能打开设备列表：${e.message}`);
  }
}

/** 打开端口，返回会话使用的 `{send, recv, close}`。 */
export async function open(port) {
  try {
    await port.open({ baudRate: 115200, bufferSize: 65536 });
  } catch (e) {
    fail('serial', e.name === 'InvalidStateError' || e.name === 'NetworkError'
      ? '相机的端口被占用。请关闭其他正在使用相机的网页或程序，再重新插拔数据线'
      : `打不开相机的端口：${e.message}`);
  }
  let queue = [];
  let gone = null;
  let wake = () => {};
  const reader = port.readable.getReader();
  const writer = port.writable.getWriter();
  const pump = (async () => {
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        queue.push(value);
        wake();
      }
      gone ??= new Error('连接已关闭');
    } catch (e) {
      gone = e;
    }
    wake();
  })();
  const link = {
    async send(data) {
      if (gone) throw gone;
      let timer;
      const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('发送超时')), SEND_LIMIT); });
      try {
        await Promise.race([writer.write(data), late]);
      } finally {
        clearTimeout(timer);
      }
    },
    /** 等到有数据或超时；超时返回空数组。 */
    async recv(ms) {
      if (!queue.length && !gone) {
        await new Promise((done) => {
          const timer = setTimeout(done, ms);
          wake = () => { clearTimeout(timer); done(); };
        });
        wake = () => {};
      }
      if (queue.length) return queue.shift();
      if (gone) throw gone;
      return new Uint8Array();
    },
    async close() {
      gone ??= new Error('连接已关闭');
      await reader.cancel().catch(() => {});
      await pump;
      reader.releaseLock();
      await writer.abort().catch(() => {});
      try { writer.releaseLock(); } catch { /* 已经释放 */ }
      await port.close().catch(() => {});
    },
  };
  try {
    // 相机在 DTR 由低变高时开始新的会话。
    await port.setSignals({ dataTerminalReady: false });
    await sleep(100);
    queue = [];
    await port.setSignals({ dataTerminalReady: true });
    await sleep(100);
  } catch (e) {
    await link.close();
    fail('serial', `没能与相机建立连接：${e.message}`);
  }
  return link;
}
