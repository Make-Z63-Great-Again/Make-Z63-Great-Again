// 版本号比较。标签形如 `v0.4.0-beta.1`，单独发布的插件是 `nraw_tier-v0.3.0-beta.1`。

/** 单独发布的插件：`[编号, 版本]`；普通标签为 `null`。 */
export function splitTag(tag) {
  const found = /^(.+?)[@-]v(\d.*)$/.exec(tag);
  return found && [found[1], found[2]];
}

const parse = (text) => {
  const found = /^v?(\d+)\.(\d+)(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(text ?? '');
  return found && { numbers: [found[1], found[2], found[3] ?? 0].map(Number), pre: found[4]?.split('.') ?? [] };
};

function comparePre(a, b) {
  // 没有后缀的是正式版，比任何 `-beta` 都新。
  if (!a.length || !b.length) return Number(!a.length) - Number(!b.length);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    if (a[i] === undefined || b[i] === undefined) return a[i] === undefined ? -1 : 1;
    if (a[i] === b[i]) continue;
    const [x, y] = [/^\d+$/.test(a[i]), /^\d+$/.test(b[i])];
    if (x && y) return Math.sign(a[i] - b[i]);
    return x !== y ? (x ? -1 : 1) : a[i] < b[i] ? -1 : 1;
  }
  return 0;
}

/** 只比主、次、修订号。看不懂时为 `null`。 */
export function compareNumbers(a, b) {
  const [x, y] = [parse(a), parse(b)];
  if (!x || !y) return null;
  const at = x.numbers.findIndex((n, i) => n !== y.numbers[i]);
  return at < 0 ? 0 : Math.sign(x.numbers[at] - y.numbers[at]);
}

/** 按语义化版本比较，返回 -1、0 或 1；看不懂时为 `null`。 */
export function compareVersions(a, b) {
  const numbers = compareNumbers(a, b);
  return numbers === 0 ? comparePre(parse(a).pre, parse(b).pre) : numbers;
}
