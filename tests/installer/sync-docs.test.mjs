// 自动同步门户文档版本的纯函数单测。

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { syncLoaderDoc, syncM6gaDoc } from '../../scripts/sync-docs.mjs';

const M6GA_BETA_SAMPLE = `---
is_readme: true
title: M6GA 当前版本
nav_id: guides

# 注释保留测试
plain_title: "Fenestra 和插件怎样用"
plain: "说明正文"
beta_version: "v0.5.4-beta.1"
beta_release_url: "https://github.com/Make-Z63-Great-Again/M6GA-Fenestra/releases/tag/v0.5.4-beta.1"
beta_plugins_url: "https://github.com/Make-Z63-Great-Again/M6GA-Plugins/releases"
# features 列表缩进与注释保留
features:
  - id: cfgmenu
    file: cfgmenu.wlm
    name: "配置菜单开关"
    use: "管理开关策略。"
---

## 正文

正文内容原样保留 {{ page.beta_version }}。
`;

const LOADER_SAMPLE = `---
is_readme: true
title: Loader 当前稳定版本

# 首页和教程页会读取下面几行
plain_title: "启动器 Loader"
plain: "启动器说明"
version: "v0.1.7"
release_url: "https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.7"
---

当前稳定版是 [v0.1.7](https://github.com/Make-Z63-Great-Again/M6GA-Loader/releases/tag/v0.1.7)，配合 Fenestra 使用。v0.1.8 是测试版，稳定性还有问题；请先用 v0.1.7。

## v0.1.7 更新要点（相对 v0.1.5）

- 历史说明必须完整保留。
`;

test('syncM6gaDoc：公测版升级到新公测版，保留注释、缩进、features 与正文', () => {
  const releases = [
    { tag_name: 'v0.5.4-beta.2', prerelease: true, published_at: '2027-01-01T10:00:00Z' },
  ];
  const once = syncM6gaDoc(M6GA_BETA_SAMPLE, releases);
  assert.match(once, /^beta_version: "v0\.5\.4-beta\.2"$/m);
  assert.match(once, /^beta_release_url: "https:\/\/github\.com\/Make-Z63-Great-Again\/M6GA-Fenestra\/releases\/tag\/v0\.5\.4-beta\.2"$/m);
  assert.doesNotMatch(once, /^version:/m);
  assert.match(once, /^# 注释保留测试$/m);
  assert.match(once, /^# features 列表缩进与注释保留$/m);
  assert.match(once, /^  - id: cfgmenu\n    file: cfgmenu\.wlm\n    name: "配置菜单开关"\n    use: "管理开关策略。"$/m);
  assert.match(once, /正文内容原样保留 \{\{ page\.beta_version \}\}。/);
  assert.equal(syncM6gaDoc(once, releases), once, '重复同步必须幂等');
});

test('syncM6gaDoc：稳定版不旧于测试版时切换到 version / release_url', () => {
  const releases = [
    { tag_name: 'v0.5.4', prerelease: false, published_at: '2027-01-02T00:00:00Z' },
    { tag_name: 'v0.5.4-beta.2', prerelease: true, published_at: '2027-01-01T10:00:00Z' },
  ];
  const stableDoc = syncM6gaDoc(M6GA_BETA_SAMPLE, releases);
  assert.match(stableDoc, /^version: "v0\.5\.4"$/m);
  assert.match(stableDoc, /^release_url: "https:\/\/github\.com\/Make-Z63-Great-Again\/M6GA-Fenestra\/releases\/tag\/v0\.5\.4"$/m);
  assert.doesNotMatch(stableDoc, /^beta_version:/m);
  assert.doesNotMatch(stableDoc, /^beta_release_url:/m);
  assert.match(stableDoc, /^beta_plugins_url: "/m);
  assert.match(stableDoc, /^  - id: cfgmenu$/m);
  assert.equal(syncM6gaDoc(stableDoc, releases), stableDoc, '稳定版重复同步必须幂等');

  // 与测试版发布时间相同时，稳定版优先。
  const tieDoc = syncM6gaDoc(M6GA_BETA_SAMPLE, [
    { tag_name: 'v0.5.4', prerelease: false, published_at: '2027-01-02T00:00:00Z' },
    { tag_name: 'v0.5.4-beta.3', prerelease: true, published_at: '2027-01-02T00:00:00Z' },
  ]);
  assert.match(tieDoc, /^version: "v0\.5\.4"$/m);
});

test('syncM6gaDoc：新公测版晚于旧稳定版时切回 beta_* 并移除 version', () => {
  const stableReleases = [
    { tag_name: 'v0.5.4', prerelease: false, published_at: '2027-01-02T00:00:00Z' },
  ];
  const betaReleases = [
    { tag_name: 'v0.5.5-beta.1', prerelease: true, published_at: '2027-01-03T00:00:00Z' },
    ...stableReleases,
  ];
  const stableDoc = syncM6gaDoc(M6GA_BETA_SAMPLE, stableReleases);
  const backToBeta = syncM6gaDoc(stableDoc, betaReleases);
  assert.match(backToBeta, /^beta_version: "v0\.5\.5-beta\.1"$/m);
  assert.match(backToBeta, /^beta_release_url: "https:\/\/github\.com\/Make-Z63-Great-Again\/M6GA-Fenestra\/releases\/tag\/v0\.5\.5-beta\.1"$/m);
  assert.doesNotMatch(backToBeta, /^version:/m);
  assert.doesNotMatch(backToBeta, /^release_url:/m);
  assert.equal(syncM6gaDoc(backToBeta, betaReleases), backToBeta);
});

test('syncM6gaDoc：保留 CRLF 行尾', () => {
  const crlfDoc = M6GA_BETA_SAMPLE.replace(/\n/g, '\r\n');
  const updated = syncM6gaDoc(crlfDoc, [
    { tag_name: 'v0.5.4-beta.2', prerelease: true, published_at: '2027-01-01T10:00:00Z' },
  ]);
  assert.ok(updated.includes('\r\n'));
  assert.equal(updated.replace(/\r\n/g, ''), updated.replace(/[\r\n]/g, ''));
});

test('syncLoaderDoc：更新稳定版字段与匹配的稳定版链接，保留风险提示与历史说明', () => {
  const releases = [
    { tag_name: 'v0.2.0-beta.1', prerelease: true, published_at: '2027-01-05T00:00:00Z' },
    { tag_name: 'v0.1.9', prerelease: false, published_at: '2027-01-04T00:00:00Z' },
    { tag_name: 'v0.1.7', prerelease: false, published_at: '2026-12-28T07:16:43Z' },
  ];
  const updated = syncLoaderDoc(LOADER_SAMPLE, releases);
  assert.match(updated, /^version: "v0\.1\.9"$/m);
  assert.match(updated, /^release_url: "https:\/\/github\.com\/Make-Z63-Great-Again\/M6GA-Loader\/releases\/tag\/v0\.1\.9"$/m);
  assert.match(updated, /当前稳定版是 \[v0\.1\.9\]\(https:\/\/github\.com\/Make-Z63-Great-Again\/M6GA-Loader\/releases\/tag\/v0\.1\.9\)/);
  assert.match(updated, /v0\.1\.8 是测试版，稳定性还有问题；请先用 v0\.1\.7。/);
  assert.match(updated, /## v0\.1\.7 更新要点（相对 v0\.1\.5）/);
  assert.match(updated, /历史说明必须完整保留。/);
  assert.equal(syncLoaderDoc(updated, releases), updated, '重复同步必须幂等');
});

test('syncLoaderDoc：仅有预发布版时不改动文档', () => {
  const updated = syncLoaderDoc(LOADER_SAMPLE, [
    { tag_name: 'v0.1.9-beta.1', prerelease: true, published_at: '2027-01-01T06:57:58Z' },
  ]);
  assert.equal(updated, LOADER_SAMPLE);
});
