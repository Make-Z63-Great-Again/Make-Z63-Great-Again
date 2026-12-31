// 内存里的文件夹句柄，行为与 FAT/exFAT 上的 File System Access API 一致：不区分大小写。
import { Card } from '../../assets/js/installer/core/card.js';
import { bytesOf, concat, textOf } from '../../assets/js/installer/core/util.js';

const error = (name, message = name) => Object.assign(new Error(message), { name });
const key = (name) => name.toUpperCase();

class FakeFile {
  kind = 'file';
  data = new Uint8Array();
  modified = 1_798_272_000_000;

  constructor(name, disk) {
    Object.assign(this, { name, disk });
  }

  async getFile() {
    const { data } = this;
    return Object.assign(new Blob([data]), { lastModified: this.modified, name: this.name });
  }

  async createWritable() {
    this.disk.fault?.('write', this.name);
    let pending = new Uint8Array();
    return {
      write: async (data) => { pending = concat(pending, data); },
      close: async () => {
        this.data = this.disk.corrupt?.(this.name, pending) ?? pending;
      },
      abort: async () => {},
    };
  }
}

export class FakeDir {
  kind = 'directory';
  items = new Map();

  constructor(name = 'Z6III', disk = {}) {
    Object.assign(this, { name, disk });
  }

  async *values() {
    yield* [...this.items.values()];
  }

  #open(name, Kind, create) {
    const found = this.items.get(key(name));
    if (found) {
      if (!(found instanceof Kind)) throw error('TypeMismatchError');
      return found;
    }
    if (!create) throw error('NotFoundError');
    const made = new Kind(name, this.disk);
    this.items.set(key(name), made);
    return made;
  }

  getFileHandle = async (name, { create } = {}) => this.#open(name, FakeFile, create);
  getDirectoryHandle = async (name, { create } = {}) => this.#open(name, FakeDir, create);

  async removeEntry(name) {
    this.disk.fault?.('remove', name);
    if (this.items.get(key(name))?.items?.size) throw error('InvalidModificationError');
    if (!this.items.delete(key(name))) throw error('NotFoundError');
  }

  /** 按路径放一个文件或（以 `/` 结尾的）文件夹。 */
  put(path, data = '') {
    const parts = path.split('/');
    const name = parts.pop();
    const dir = parts.reduce((d, p) => d.#open(p, FakeDir, true), this);
    if (name) dir.#open(name, FakeFile, true).data = typeof data === 'string' ? bytesOf(data) : data;
    return this;
  }

  get(path) {
    return path.split('/').reduce((d, p) => d?.items?.get(key(p)), this);
  }

  bytes = (path) => this.get(path)?.data;
  text = (path) => (this.get(path) ? textOf(this.get(path).data) : undefined);
  names = (path) => [...(path ? this.get(path) : this).items.values()].map((i) => i.name).sort();
}

export function fakeCard(files = {}, fs = 'exfat') {
  const root = new FakeDir();
  for (const [path, data] of Object.entries(files)) root.put(path, data);
  return { root, card: new Card(root, fs) };
}
