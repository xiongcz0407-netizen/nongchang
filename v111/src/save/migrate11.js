// 存档 sv 10 → 11（V1.2 设计15 热闹感）：s.crowd（待发的大事、路过访客算到哪、加 AI 好友的请求）。
// 路过的访客从迁移这一刻起算（不补以前的）；邻居随等级多出来的下次 settleNeighbors 自己补。
export function migrate10to11(s, t = Date.now()) { if (!s.crowd) s.crowd = { out: [], pass: { at: s.t || t }, today: { day: 0, n: 0 }, ask: {} }; return s; }
