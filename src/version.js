// APP_V = 大版本 × 100 + 小号（V0.1 = 1，V1.0 = 100）；推过的号不能再用
// 14-04：小修版的名字（V1.1.1）跟号对不上公式，写进 VNAME；15-02：V1.2 = 110
export const APP_V = 110; // V1.2（15-02；V1.0 / V1.1 / V1.1.1 都没推过，V1.2 第一次上线）
const VNAME = { 102: 'V1.1.1', 110: 'V1.2' };
export const versionText = (v = APP_V) => VNAME[v] || `V${Math.floor(v / 100)}.${v % 100}`;
