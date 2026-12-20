// 更新说明（11-01）：升级后第一次进游戏弹一次「这一版新加了什么」。
//   本机记看过的版本 nc_seen_v；第一次装的新玩家不弹（直接记成现在的版本）。
//   pendingNotes() → { v, name, lines:[...] }（把比看过的版本新的各版本合在一起，新的在前）或 null；markNotesSeen() 记下。
import { cfg } from './config.js';
import { APP_V, versionText } from '../version.js';
import { storage } from '../save/storage.js';

export const SEEN_KEY = 'nc_seen_v';
export function pendingNotes(hasSave = true) {
  const seen = +(storage.get(SEEN_KEY) || 0);
  if (!seen && !hasSave) { markNotesSeen(); return null; } // 新玩家
  if (seen >= APP_V) return null;
  const vs = Object.keys(cfg.changelog || {}).filter((k) => /^\d+$/.test(k)).map(Number).filter((v) => v > seen && v <= APP_V).sort((a, b) => b - a);
  const lines = vs.flatMap((v) => cfg.changelog[v]);
  return lines.length ? { v: APP_V, name: versionText(), lines } : (markNotesSeen(), null);
}
export function markNotesSeen() { storage.set(SEEN_KEY, String(APP_V)); }
