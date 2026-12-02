import {setupHome} from './outline.mjs';
// Existing published root deep links keep working, but the bare URL is home.
const profile=new URLSearchParams(location.search).get('profile');
if(['baseline','led','input','timer'].includes(profile)){
  location.replace(new URL('assembly/?profile='+profile,location.href));
}else setupHome();
