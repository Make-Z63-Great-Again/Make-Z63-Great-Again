// 新手教程：第一次打开时介绍每个界面是做什么的，之后可以从导航里再次打开。

import { h } from './dom.js';
import { Btn, Glyph, Note } from './parts.js';
import { signal } from './signal.js';
import { go, keep } from './store.js';

/** `page`：讲解时切到这一页。`focus`：在导航里圈出的地方。 */
const STEPS = [
  {
    title: '欢迎使用在线安装器',
    lines: ['这是给尼康 Z6III（固件 C2.01）安装插件的工具，不用下载软件。', '接下来用一分钟带你认识每个界面，随时可以点「跳过」。', '之后想再看，点导航里的「新手教程」。'],
  },
  {
    title: '存储卡：先选中它', focus: 'volume',
    lines: ['把相机的存储卡用读卡器接到电脑，点「选择存储卡」，在弹出的窗口里选中它最外面的一层。', '浏览器会问是否允许修改，选「允许」。制卡、装插件都是对这张卡操作。', '下次打开时点「继续使用」就行，也可以把卡直接拖进网页。'],
  },
  {
    title: '状态：先看这里', page: 'status', focus: 'status',
    lines: ['列出这张卡上有什么：启动文件、Core 与 Port、插件和启动包。', '哪一项有问题，旁边就有处理它的按钮。', '上手时遇到不确定的事，先回到这一页看看。'],
  },
  {
    title: '制卡：准备升级用的卡', page: 'card', focus: 'card',
    lines: ['先选升级通道。官方升级通道用 CFB 卡或 SD 卡都行：选官方 C2.01 固件，合成后在相机的「固件版本」里更新。', '机内 zplugin 升级通道要用 CFB 卡：点「一键制卡」，再到「刷写」页看怎么开机。', '两种方式都会一并装好 Core 与 Port。'],
  },
  {
    title: '插件：挑选和管理插件', page: 'plugins', focus: 'plugins',
    lines: ['「插件市场」里是官方发布的插件，点开看介绍，一键装到卡上。', '「卡上的插件」里可以启用、停用或卸载，本地的 .wlm 拖进网页就能装。', '两边都按相机菜单的分类排列。改完后启动包会自动重建。'],
  },
  {
    title: '主题：给相机换个样子', page: 'theme', focus: 'theme',
    lines: ['从主题仓库下载主题，装到卡上。预览是主题作者在相机上截的图。', '装好以后，在相机的「设定菜单 › 显示风格」里选用，随时可以换回默认。'],
  },
  {
    title: '刷写：给相机装上 Loader', page: 'flash', focus: 'flash',
    lines: ['相机靠机内的 Loader 加载卡上的插件，所以第一次用要先刷写。', '卡做好以后来这一页，先选升级通道，再照着步骤在相机上操作，不用连接电脑。', '写入过程中不要关机，也不要取出存储卡。'],
  },
  {
    title: '日志：做过什么、出了什么错', page: 'logs', focus: 'logs',
    lines: ['「相机日志」是相机在这张卡上留下的记录。', '点「分析日志」，看这次启动用了多久、插件有没有加载成功。', '遇到问题请求帮助时，点「提取相机日志」，把下载的 zip 发出去。', '「操作记录」是你在这个浏览器里做过的每一步。'],
  },
  {
    title: '恢复：出问题时回来', page: 'recovery', focus: 'recovery',
    lines: ['插件突然都不加载时，在这里清除残留的启动标志。', '每次改动前都会在卡上留备份，这里可以恢复。', '导航里「恢复」旁边出现小点，就是提醒你需要处理。'],
  },
  {
    title: '关于：说明和许可', page: 'about', focus: 'about',
    lines: ['查看这个浏览器支持哪些功能，还有使用前的注意事项。', '建议的第一步：选好卡，在「状态」里确认，再依次去「制卡」「插件」「刷写」。'],
  },
];

/** 当前讲到第几步；空表示没有在讲。 */
const at = signal(null);
export const tourFocus = () => (at() === null ? null : STEPS[at()].focus);

function enter(index) {
  at.set(index);
  if (STEPS[index].page) go(STEPS[index].page);
}
export const startTour = () => enter(0);

/** 结束教程并记住已经看过。 */
function endTour() {
  const last = at() === STEPS.length - 1;
  at.set(null);
  if (last) go('status');
  keep('tour', true);
}

export function Tour() {
  if (at() === null) return null;
  const { title, lines, page } = STEPS[at()];
  const last = at() === STEPS.length - 1;
  return h('div', {
    class: 'tour', key: 'tour', role: 'dialog', 'aria-label': '新手教程', tabindex: -1, onMount: (el) => el.focus({ preventScroll: true }),
    onKeydown: (e) => { if (e.key === 'Escape') endTour(); },
  },
  h('header', { class: 'row' }, page && Glyph(page), h('strong', {}, title), h('span', { class: 'gap' }), Note(`${at() + 1} / ${STEPS.length}`)),
  h('div', { 'aria-live': 'polite' }, lines.map((line) => Note(line))),
  h('div', { class: 'row' },
    !last && Btn({ key: 'skip', label: '跳过', kind: 'quiet', onPress: endTour }),
    h('span', { class: 'gap' }),
    at() > 0 && Btn({ key: 'back', label: '上一步', onPress: () => enter(at() - 1) }),
    Btn({ key: 'next', label: last ? '完成' : '下一步', kind: 'primary', onPress: () => (last ? endTour() : enter(at() + 1)) })));
}
