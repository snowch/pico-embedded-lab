const root=new URL('../',import.meta.url),key=root.pathname+':progress-v1';
export function completed(){
  try{const p=JSON.parse(localStorage.getItem(key)||'[]');return new Set(Array.isArray(p)?p.filter(x=>typeof x==='string'):[]);}catch{return new Set();}
}
export function toggleComplete(id){
  const p=completed();if(p.has(id))p.delete(id);else p.add(id);
  try{localStorage.setItem(key,JSON.stringify([...p]));}catch{}
  return p;
}
const predictionKey=id=>root.pathname+':prediction:'+id;
export function getPrediction(id){try{return localStorage.getItem(predictionKey(id))||'';}catch{return '';}}
export function savePrediction(id,value){try{localStorage.setItem(predictionKey(id),value);}catch{}}
