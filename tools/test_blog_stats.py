import json, re, sys
import quickjs

src = open(sys.argv[1], encoding='utf-8').read()
src = re.sub(r'^export\s+', '', src, flags=re.M)
ctx = quickjs.Context()
ctx.eval(src)
ctx.eval("""
var rows = [];
var base = new Date(2026, 10, 28);
var vals = [268, 163, 120, 141, 98, 110, 133, 155, 171, 149, 160, 180, 210, 190, 175, 166, 158, 148, 140, 132, 128, 120, 115, 110, 108, 101, 96, 92, 88, 84, 80, 76, 72, 68, 64];
for (var i = 0; i < vals.length; i++) {
  var d = new Date(base.getTime() - i * 86400000);
  rows.push({stat_date: d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'), views: vals[i], visits: Math.round(vals[i]*0.57), unique_visitors: Math.round(vals[i]*0.55), search_inflow: Math.round(vals[i]*0.06), main_inflow: 1, data_source: i < 3 ? 'actual' : 'estimated'});
}
function run(){
  var day = aggregate(rows, {period:'day', count: 7, endDate: new Date(2026,10,30)});
  var week = aggregate(rows, {period:'week', count: 4, endDate: new Date(2026,10,30)});
  var month = aggregate(rows, {period:'month', count: 3, endDate: new Date(2026,10,30)});
  var reports = buildWeeklyReports(rows, {limit: 4, now: new Date(2026,10,30)});
  var snap = latestSnapshot(rows, new Date(2026,10,30));
  var dup1 = findDuplicateTopic('경계선지능 아이 수학 문장제 지도법', [{title:'경계선지능 아이, 계산은 하는데 수학 문장제는 왜 어려울까요? 문장제 지도법 5단계'}], []);
  var dup2 = findDuplicateTopic('초등 저학년 받아쓰기 지도 전략', [{title:'경계선지능 아이, 계산은 하는데 수학 문장제는 왜 어려울까요? 문장제 지도법 5단계'}], [{topic_title:'초등 저학년 받아쓰기 지도 전략', status:'suggested'}]);
  var dup3 = findDuplicateTopic('느린학습자 학부모 상담 준비법', [{title:'난독증, 이것만은 오해하지 마세요'}], []);
  return JSON.stringify({day: day, week: week, month: month, reports: reports, snap: {latest: snap.latest && snap.latest.stat_date, views: snap.latest && snap.latest.views, rate: snap.delta.views}, dup: [dup1.duplicate, dup1.reason, dup2.duplicate, dup2.reason, dup3.duplicate]});
}
""")
res = json.loads(ctx.eval("run()"))
print("day keys:", [(d['label'], d['views'], d['mix'], d['hasData']) for d in res['day']])
print("week:", [(w['label'], w['views'], w['mix'], w['daysWithData'], w['unique_visitors']) for w in res['week']])
print("month:", [(m['label'], m['views'], m['daysWithData']) for m in res['month']])
print("reports:", [(r['label'], r['totals']['views'], r['mix'], r['estimatedDays']) for r in res['reports']])
print("snap:", res['snap'])
print("dup:", res['dup'])
