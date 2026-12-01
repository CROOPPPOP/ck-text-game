import { createStartFor, runYear, PolicyName } from '../src/lib/scenarios/autoplay';

const STATUSES = (process.argv[3] ?? '소작농,도제').split(',');
const POLICIES: PolicyName[] = (process.argv[4] ?? 'passive,first,greedy').split(',') as PolicyName[];
const SEEDS = Number(process.argv[2] ?? 20);

const pad = (value: string | number, width: number) => String(value).padEnd(width);
console.log(pad('신분', 10), pad('정책', 10), pad('시작금', 8), pad('12월금', 8), pad('명성', 6), pad('신앙', 6), pad('스트레스', 8), pad('진행%', 6), pad('사건수', 6), '승격(도달률/평균월)');
for (const status of STATUSES) {
  for (const policy of POLICIES) {
    let startGold = 0, endGold = 0, prestige = 0, piety = 0, stress = 0, progress = 0, events = 0, promoted = 0, promotedMonths = 0, broke = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const initial = createStartFor(status, seed);
      const report = runYear(initial, seed, { policy, petition: true });
      const first = report.snapshots[0];
      const last = report.snapshots[report.snapshots.length - 1];
      startGold += first.gold; endGold += last.gold; prestige += last.prestige; piety += last.piety; stress += last.stress;
      progress += last.promotionProgress; events += report.eventsSeen.length;
      if (report.promotedTo) { promoted++; promotedMonths += report.promotedAtMonth ?? 0; }
      if (last.gold <= 0) broke++;
    }
    const n = SEEDS;
    console.log(pad(status, 10), pad(policy, 10), pad((startGold / n).toFixed(1), 8), pad((endGold / n).toFixed(1), 8), pad((prestige / n).toFixed(0), 6), pad((piety / n).toFixed(0), 6), pad((stress / n).toFixed(0), 8), pad((progress / n).toFixed(0), 6), pad((events / n).toFixed(1), 6), `${promoted}/${n}${promoted ? ` @${(promotedMonths / promoted).toFixed(1)}` : ''}${broke ? ` 파산${broke}` : ''}`);
  }
}
