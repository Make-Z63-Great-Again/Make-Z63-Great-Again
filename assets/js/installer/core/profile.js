// 唯一支持的目标：Z6III C2.01。没有机型表，也没有机型选择。

export const MODEL = 'Z6III';
export const VENDOR = 'Nikon';
export const FIRMWARE = 'C2.01';
/** 插件与档案里的固件编码：高 16 位主版本，低 16 位次版本。 */
export const FIRMWARE_CODE = 0x00020001;
/** 相机从 NOR 读出的版本串前缀，完整形式是 `Ver.02.01.xx`。 */
export const FIRMWARE_TAG = 'Ver.02.01.';
/** Fenestra 为 Z6III C2.01 使用的 `<TAG6>`。 */
export const FENESTRA_TAG = '236BBD';

/** C2.01 EG 的精确长度。 */
export const EG_BYTES = 88830365;
export const EG_LIMIT = 0x05980000 - 0x00160000;
export const LI_LIMIT = 0xa740 * 2048;
/** LI 必须按 NAND 页对齐。 */
export const LI_PAGE = 2048;

/** C2.00 的原厂摘要，只用来**拒绝** C2.00 镜像。 */
export const C200_EG_SHA256 = '17839bc16165b28e2043cee5ddd50cfd64020688118530b78fd146ddaa68059e';
export const C200_LI_SHA256 = '56a14be8dbc941e820348a5f08ffe407086ef57c51686b011ad57d2e00181aec';

/** Z6III 只从 CFexpress 槽启动。 */
export const BOOT_SLOT = 'CFexpress Type B';
export const BOOT_CHORD = 'AF-ON + ISO + 快门（按到底）';

export const isTargetFirmware = (tag) => tag.startsWith(FIRMWARE_TAG);
/** 把 `0x00020001` 显示成 `2.01`。 */
export const firmwareLabel = (code) => `${code >>> 16}.${String(code & 0xffff).padStart(2, '0')}`;
