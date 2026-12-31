// 合成的插件、镜像与发布站点，内容没有意义，不含任何尼康数据。
import { FIRMWARE_CODE } from '../../assets/js/installer/core/profile.js';
import { apiOf } from '../../assets/js/installer/core/release.js';
import { M6Error, bytesOf, concat, crc16, crc32, le32, put16, sha256, sha256hex } from '../../assets/js/installer/core/util.js';

export const code = (want) => (e) => e.code === want || new Error(`${e.code ?? e.stack}：${e.message}`);
export const le16 = (...values) => {
  const out = new Uint8Array(values.length * 2);
  values.forEach((v, i) => put16(out, i * 2, v));
  return out;
};
const field = (text) => concat(bytesOf(text), new Uint8Array(32 - text.length));

export async function v6(model = 'Z6III', firmware = FIRMWARE_CODE, region = 1) {
  const body = bytesOf('PATCHED!');
  const table = concat(le32(region, 8, 0x100, 0, 288, 0, 0, crc32(body)), body);
  return concat(
    bytesOf('ZPLUGIN\0'), le16(6, 256, 32, 0), le32(1, region, firmware, 0), field('Nikon'), field(model),
    le32(0x1000, 0, 256, 0, 288, 0, 256 + table.length, 0), new Uint8Array(96), await sha256(table), table,
  );
}

export async function v7(members) {
  let at = 128 + members.length * 24;
  const entries = members.map(([region, data]) => {
    const entry = le32(region, 0, at, 0, data.length, 0);
    at += data.length;
    return entry;
  });
  const body = concat(...entries, ...members.map(([, data]) => data));
  return concat(
    bytesOf('ZPLUGIN\0'), le16(7, 128, 24, 0), le32(FIRMWARE_CODE, members.length, 128 + body.length, 0),
    field('Nikon'), field('Z6III'), await sha256(body), body,
  );
}

export function eg(bytes = 6000, version = 'Ver.02.01.00') {
  const out = Uint8Array.from({ length: bytes }, (_, i) => Math.imul(i, 2654435761) >>> 24);
  out.set(le32(0x14000010));
  out.set(bytesOf(`Engine %s - %d\0${version}\0`), 1000);
  return out;
}

export const li = (pages = 3) => concat(bytesOf('NISI'), new Uint8Array(pages * 2048 - 4).fill(0x5a));
export const member = (data) => concat(data, le16(crc16(data)).reverse());

/** 合成的发布站点。`live=false` 模拟查不到 GitHub。 */
export class Site {
  live = true;
  repos = {};
  github = {};
  files = new Map();
  texts = new Map();

  /** 每项：`{tag, prerelease, at, name, data, mirrored}`；有多个附件时用 `files: {名字: 内容}`。 */
  async publish(repo, list) {
    const releases = [];
    for (const { tag, prerelease = false, at = '2026-12-26T00:00:00Z', name, data, files = { [name]: data }, mirrored = true } of list) {
      const assets = [];
      for (const [file, content] of Object.entries(files)) {
        assets.push({ name: file, digest: `sha256:${await sha256hex(content)}` });
        if (mirrored) this.files.set(`${repo}/${tag}/${file}`, content);
      }
      releases.push({ tag_name: tag, prerelease, published_at: at, body: '发布说明', assets, mirrored });
    }
    this.github[repo] = releases;
    this.repos[repo] = releases.filter((r) => r.mirrored);
  }

  mirror = async () => structuredClone({ repos: this.repos });
  json = async (url) => {
    if (!this.live) throw new M6Error('io', '断网');
    const repo = Object.keys(this.github).find((r) => apiOf(r) === url);
    return structuredClone(this.github[repo] ?? []);
  };
  text = async (url) => this.texts.get(url) ?? Promise.reject(new M6Error('http', '没有'));
  file = async (...path) => this.files.get(path.join('/')) ?? Promise.reject(new M6Error('http', '没有'));
}
