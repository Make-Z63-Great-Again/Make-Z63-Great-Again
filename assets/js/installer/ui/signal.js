// 界面状态。值一变就通知所有监听者，由 main.js 统一重画。

const listeners = new Set();
export const onChange = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** `x()` 取值，`x.set(v)` 改值。 */
export function signal(value) {
  const read = () => value;
  read.set = (next) => {
    if (Object.is(next, value)) return;
    value = next;
    for (const listener of listeners) listener();
  };
  return read;
}
