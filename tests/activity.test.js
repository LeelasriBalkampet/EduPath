import {test} from "node:test";
import assert from "node:assert/strict";
import {dayKey,calendarDays,groupActivity,currentStreak,nextLesson} from "../src/utils/activity.js";
test("Calendar marks only recorded activity, respects local date and missing days",()=>{
 const today=new Date(2026,11,30,12),yesterday=new Date(2026,11,29,12);
 const days=groupActivity([{type:"lesson",at:today},{type:"assessment",at:today},{type:"tutor",at:yesterday},{type:"other",at:today}]);
 assert.equal(days[dayKey(today)].total,2);assert.equal(currentStreak(days,today),2);
 assert.equal(days["2026-12-28"],undefined);
 assert.equal(calendarDays(new Date(2026,11,1)).filter(Boolean).length,31);
 assert.equal(calendarDays(new Date(2026,11,1))[0],null);
});
test("Continue selects first incomplete lesson",()=>{
 assert.equal(nextLesson({completedLessonIds:["a"],lessons:[{_id:"a"},{_id:"b"}]})._id,"b");
 assert.equal(nextLesson({completedLessonIds:["a"],lessons:[{_id:"a"}]}),null);
});
