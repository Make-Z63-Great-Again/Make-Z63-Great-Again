// 极小的界面渲染：用 `h` 描述页面，`patch` 只改动不同的地方，所以焦点、输入内容和动画
// 在重画后都还在。文字一律写成文本节点，不解析 HTML。

const SVG = 'http://www.w3.org/2000/svg';
const SVG_TAGS = new Set(['svg', 'use', 'path', 'g']);
/** 这些要设成属性值本身，写成 HTML 属性不会更新。 */
const LIVE = new Set(['value', 'checked', 'disabled', 'open']);

export const h = (tag, props, ...kids) => ({
  tag,
  props: props ?? {},
  kids: kids.flat(Infinity).filter((k) => k != null && k !== false && k !== true && k !== ''),
});

/** 兄弟之间的身份：有 `key` 用 `key`，没有就用「同类里的第几个」。 */
function identify(kids) {
  const seen = new Map();
  return kids.map((kid) => {
    const node = typeof kid === 'object' ? kid : { tag: '#text', props: {}, text: String(kid) };
    const kind = node.tag;
    if (node.props.key !== undefined) return [`${kind}:${node.props.key}`, node];
    const n = seen.get(kind) ?? 0;
    seen.set(kind, n + 1);
    return [`${kind}#${n}`, node];
  });
}

function setProp(el, name, value) {
  if (name === 'key' || name === 'onMount') return;
  if (name.startsWith('on')) el[name.toLowerCase()] = value ?? null;
  else if (LIVE.has(name)) {
    if (el[name] !== value) el[name] = value ?? false;
  } else if (value == null || value === false) el.removeAttribute(name);
  else el.setAttribute(name, value === true ? '' : value);
}

function update(el, was, node) {
  // 先有选项，才能选中其中一个。
  patch(el, node.kids);
  for (const name in was) if (!(name in node.props)) setProp(el, name, null);
  for (const name in node.props) {
    if (LIVE.has(name) || node.props[name] !== was[name]) setProp(el, name, node.props[name]);
  }
}

/** 让 `parent` 的内容与 `kids` 一致。`parent` 里只应有由它画出来的内容。 */
export function patch(parent, kids) {
  const old = parent.vkids ?? new Map();
  const next = new Map();
  const mounted = [];
  const wanted = identify([kids].flat(Infinity).filter((k) => k != null && k !== false && k !== ''));
  // 先去掉不要的，留下的就不必移动；移动会丢掉焦点。
  const ids = new Set(wanted.map(([id]) => id));
  for (const [id, { el }] of old) if (!ids.has(id)) el.remove();
  let at = parent.firstChild;
  for (const [id, node] of wanted) {
    let item = old.get(id);
    if (!item) {
      const el = node.tag === '#text'
        ? document.createTextNode('')
        : SVG_TAGS.has(node.tag)
          ? document.createElementNS(SVG, node.tag)
          : document.createElement(node.tag);
      item = { el, props: {} };
      if (node.props.onMount) mounted.push([node.props.onMount, el]);
    }
    if (node.tag === '#text') {
      if (item.el.data !== node.text) item.el.data = node.text;
    } else update(item.el, item.props, node);
    if (item.el === at) at = at.nextSibling;
    else parent.insertBefore(item.el, at);
    next.set(id, { el: item.el, props: node.props });
  }
  parent.vkids = next;
  for (const [run, el] of mounted) run(el);
}
