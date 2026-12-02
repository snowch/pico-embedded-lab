import {demo} from '../site/demo.mjs';
import {boardLessons} from '../site/board-lessons.mjs';
import {armLessons} from '../site/arm/lessons.mjs';
export const rvCases=[
  {id:'baseline',source:demo,from:'0x18(t0)',to:'0x20(t0)'},
  {id:'led',source:boardLessons.led.source,from:'0x56','to':'0x156'},
  {id:'input',source:boardLessons.input.source,from:'beqz t2, low',to:'bnez t2, low'},
  {id:'timer',source:boardLessons.timer.source,from:'li t4, 64',to:'li t4, 128'}
];
export const armCases=armLessons.map(l=>({id:l.id,source:l.source,from:l.challenge.from,to:l.challenge.to}));
