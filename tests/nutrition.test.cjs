const fs=require('node:fs'),assert=require('node:assert/strict');
const N=new Function(fs.readFileSync(__dirname+'/../nutrition.js','utf8')+';return FuelNutrition')();
const data=new Function(fs.readFileSync(__dirname+'/../recipes.js','utf8')+';return {FOOD,RECIPES,plan,macros}')();
const date='2026-12-28',phase={from:'2026-11-30',to:'2027-02-21',goal:'loss',rate:.5};
function fixture(values){const s={cal:2000,phases:[phase],weigh:[],nutritionChecks:[]};for(let w=0;w<3;w++)for(const d of [1,4])s.weigh.push({date:N.shift('2026-12-07',w*7+d),kg:values[w]});for(let i=0;i<14;i++)s.nutritionChecks.push({date:N.shift('2026-12-14',i),followed:true,hunger:2,fatigue:2});return s}
assert(!N.date('2026-02-31'));assert(N.valid({}));assert(!N.valid({phases:[phase,phase]}));
let s=fixture([100,100,100]);assert(N.valid(s));assert.equal(N.review(s,date).suggested,1900);assert.equal(N.review({...s,nutritionChecks:[]},date).suggested,null);assert.equal(N.review({...s,weigh:s.weigh.slice(1)},date).suggested,null);
assert.equal(N.review({...s,nutritionChecks:s.nutritionChecks.map(c=>({...c,hunger:5}))},date).action,'review');
assert.equal(N.review(fixture([100,99.5,99]),date).action,'hold');assert.equal(N.review(fixture([100,98,96]),date).suggested,2100);assert.equal(N.review(fixture([100,102,100]),date).suggested,null);
assert.equal(N.review({...s,phases:[{...phase,from:'2026-12-20'}]},date).suggested,null);assert.equal(N.review({...s,phases:[{...phase,to:date}]},date).action,'review');
assert.equal(N.review({...s,lastNutritionAdjustment:'2026-12-22'},date).suggested,null);
assert.equal(N.review({...s,cal:1500},date).suggested,null);
const week=data.plan(2000,200,[],[],[]),before=JSON.stringify(week);
for(const cal of [1500,1900,2100,3500]){
 const resized=N.resizeWeek(week,cal,200,data.FOOD);
 assert.equal(JSON.stringify(week),before);
 assert.deepEqual(resized.l.map(r=>r.id),week.l.map(r=>r.id));
 for(const k of ['b','d','s'])assert.equal(resized[k].id,week[k].id);
 for(const l of resized.l){
  const total=[resized.b,l,resized.d,resized.s].reduce((n,r)=>n+data.macros(r)[0],0);assert(total<=cal+.01);
  for(const r of [resized.b,l,resized.d,resized.s]){
   const old=[week.b,...week.l,week.d,week.s].find(v=>v.id===r.id);
   assert.deepEqual(Object.keys(r.ingredients),Object.keys(old.ingredients));
   assert(Object.values(r.ingredients).every(v=>Number.isInteger(v)&&v>0));
  }
 }
}
console.log('PASS nutrition dates, phase boundaries, coverage, adherence, fatigue, outliers, calorie bounds and recipe-preserving portions');
