export function bytes(n) {
  if (n < 1024) return `${n} 字节`;
  const units = ['KiB', 'MiB', 'GiB', 'TiB'];
  let [value, unit] = [n / 1024, 0];
  while (value >= 1024 && unit < units.length - 1) [value, unit] = [value / 1024, unit + 1];
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

export function time(ms) {
  if (ms == null) return '时间未知';
  const d = new Date(ms);
  const two = (n) => String(n).padStart(2, '0');
  const day = [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join('-');
  return `${day} ${[d.getHours(), d.getMinutes(), d.getSeconds()].map(two).join(':')}`;
}

export const fileName = (path) => path.split(/[\\/]/).pop();

/** 改动插件之后的一句话结果。 */
export const changeText = (what, change) =>
  [what, `启动包含 ${change.packaged} 个插件`, change.warning].filter(Boolean).join('。');
