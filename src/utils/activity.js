export function dayKey(value) {
  const d = new Date(value);
  if(Number.isNaN(d.getTime()))return '';
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function groupActivity(events) {
  const days = {};
  for(const e of events||[]) {
    const k=dayKey(e.at);
    if(!k||!['lesson','assessment','tutor'].includes(e.type))continue;
    days[k] ||= {lesson:0,assessment:0,tutor:0,total:0};
    days[k][e.type]++;days[k].total++;
  }
  return days;
}
export function calendarDays(month) {
  const year=month.getFullYear(),m=month.getMonth();
  const first=new Date(year,m,1),count=new Date(year,m+1,0).getDate();
  return [...Array(first.getDay()).fill(null),...Array.from({length:count},(_,i)=>new Date(year,m,i+1))];
}
export function currentStreak(days,now=new Date()) {
  let date=new Date(now.getFullYear(),now.getMonth(),now.getDate()),n=0;
  if(!days[dayKey(date)])date.setDate(date.getDate()-1);
  while(days[dayKey(date)]){n++;date.setDate(date.getDate()-1);}
  return n;
}
export function nextLesson(course) {
  const ids=new Set((course.completedLessonIds||[]).map(String));
  return course.lessons?.find(l=>!ids.has(String(l._id)))||null;
}
