// 唯一支持的目标：Z6III C2.01。没有机型表，也没有机型选择。

export const MODEL = 'Z6III';
export const VENDOR = 'Nikon';
export const FIRMWARE = 'C2.01';
/** 插件里的固件编码：高 16 位主版本，低 16 位次版本。 */
export const FIRMWARE_CODE = 0x00020001;
/** Fenestra 为 Z6III C2.01 使用的 `<TAG6>`。 */
export const FENESTRA_TAG = '236BBD';

/** 尼康发布的 C2.01 更新包，放在卡的根目录由相机安装。 */
export const PACKAGE = 'Z6_3_0201.bin';
export const PACKAGE_BYTES = 117641453;
export const PACKAGE_SHA256 = '2369c01dcc194c1b9517e91ad2ee8bab8ff03cf52635473404ce8553b59ce131';

/** 检查 `.zplugin` 时用到的区域大小：EG 的精确长度与 LI 的上限。 */
export const EG_BYTES = 88830365;
export const LI_LIMIT = 0xa740 * 2048;

/** SAPP 只从 CFexpress 槽启动。 */
export const BOOT_SLOT = 'CFexpress Type B';
export const BOOT_CHORD = 'AF-ON + ISO + 快门（按到底）';

/** 把 `0x00020001` 显示成 `2.01`。 */
export const firmwareLabel = (code) => `${code >>> 16}.${String(code & 0xffff).padStart(2, '0')}`;
