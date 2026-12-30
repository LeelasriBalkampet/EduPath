import {dayKey} from "./activity.js";
export function plannedLessons(courses=[]){
 return courses.flatMap(course=>{
  const completed=new Set((course.completedLessonIds||[]).map(String));
  return (course.lessons||[]).flatMap(lesson=>{
   const date=course.schedule?.[String(lesson._id)];
   return typeof date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(date)?[{course,lesson,date,completed:completed.has(String(lesson._id))}]:[];
  });
 }).sort((a,b)=>a.date.localeCompare(b.date)||a.course.title.localeCompare(b.course.title));
}
export function planStatus(plan,now=new Date()){
 return plan.completed?"Completed":plan.date<dayKey(now)?"Overdue":plan.date===dayKey(now)?"Today":"Planned";
}
export function dateLabel(date,full=false){
 return new Date(date+"T12:00:00").toLocaleDateString(undefined,{month:"short",day:"numeric",...(full?{year:"numeric"}:{})});
}
