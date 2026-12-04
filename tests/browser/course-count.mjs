// Independent declared curriculum count, not a value scraped from the UI
// or the production navigation/progress list. Keep historical release
// snapshots and explicit all-profile inventory assertions separate.
import {lessons} from '../../site/course/lessons.mjs';
import {armLessons} from '../../site/arm/lessons.mjs';
import {rvCases} from '../assembly-physical-cases.mjs';
export const courseCount=lessons.length+armLessons.length+rvCases.length;
