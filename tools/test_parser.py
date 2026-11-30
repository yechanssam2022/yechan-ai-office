import json, re, sys
import quickjs

path = sys.argv[1]
src = open(path, encoding='utf-8').read()
src = re.sub(r'^export\s+', '', src, flags=re.M)

ctx = quickjs.Context()
ctx.eval(src)
ctx.eval("""
var now = new Date(2026, 10, 30, 3, 45, 0); // 2026-11-30 03:45 KST
function iso(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
function run(text){ var r = parseScheduleText(text, now); return JSON.stringify({text:text, ok:r.ok, title:r.title, start:r.start?iso(r.start):null, end:r.end?iso(r.end):null, spanEnd:r.spanEnd?iso(r.spanEnd):null, spanDays:r.spanDays, recurrence:r.recurrence, priority:r.priority, remind:r.remindMinutes, location:r.location, warnings:r.warnings}); }
""")

cases = [
    "내일 오후 3시 학부모 상담",
    "오늘 3시반 서류 제출",
    "다음주 화요일 4시 30분 수업 준비",
    "매주 월요일 9시 주간 회의",
    "12/5 저녁 7시 연구소 모임 2시간",
    "매월 1일 10시 정산",
    "11월 30일 오전 10시 회의",
    "3시부터 5시까지 워크숍",
    "내일 학부모 상담",
    "30분 전 알림으로 내일 2시 통화",
    "수요일 7시 저녁 식사",
    "중요! 모레 오전 11시 장소: 3층 회의실 기획 회의",
    # 기간 일정
    "월요일부터 일요일까지 기초학력 연수 오전 9시부터 12시까지",
    "12/1~12/7 겨울 집중 연수",
    "12월 1일부터 12월 7일까지 연수",
    "12월 1일부터 7일까지 워크숍",
    "월~금 워크숍",
    "오늘부터 모레까지 집중 점검",
]
for c in cases:
    res = json.loads(ctx.eval("run(%s)" % json.dumps(c)))
    print(json.dumps(res, ensure_ascii=False))
