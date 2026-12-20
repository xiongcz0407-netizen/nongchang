// 存档 sv 8 → 9（12-13，设计13）：商城（申请、VIP、月卡、战令、限购、首充双倍）、邮箱、GM 指令记录——第一次用到时再建。
export function migrate8to9(s) {
  for (const k of ['paid', 'mail']) if (s[k] === undefined) s[k] = null;
  if (!s.gmDone) s.gmDone = []; if (!s.gmSnaps) s.gmSnaps = [];
  return s;
}
