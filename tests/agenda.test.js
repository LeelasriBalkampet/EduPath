import test from 'node:test';
import assert from 'node:assert/strict';
import {plannedLessons,planStatus} from '../src/utils/agenda.js';
test('Saved study dates are ordered and completion is distinct from due status',()=>{
 const courses=[{_id:'c1',title:'SQL',lessons:[{_id:'a'},{_id:'b'},{_id:'c'}],schedule:{a:'2026-12-25',b:'2027-01-02',c:'2026-12-30'},completedLessonIds:['a']}];
 const plans=plannedLessons(courses);
 assert.deepEqual(plans.map(p=>p.lesson._id),['a','c','b']);
 const today=new Date(2026,11,30,12);
 assert.deepEqual(plans.map(p=>planStatus(p,today)),['Completed','Today','Planned']);
});
