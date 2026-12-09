/* FUEL nutrition policies. Independent of FORGE; no shared storage or messaging. */
const FuelNutrition=(()=>{
 const goals=['loss','maintain','gain'];
 const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
 const shift=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
 const week=d=>shift(d,-((new Date(d+'T12:00:00Z').getUTCDay()+6)%7));
 function valid(s){return (s.lastNutritionAdjustment===undefined||date(s.lastNutritionAdjustment))&&(s.weigh===undefined||Array.isArray(s.weigh)&&s.weigh.length<=730&&s.weigh.every(r=>r&&date(r.date)&&Number.isFinite(r.kg)&&r.kg>=30&&r.kg<=350)&&new Set(s.weigh.map(r=>r.date)).size===s.weigh.length)&&(s.nutritionChecks===undefined||Array.isArray(s.nutritionChecks)&&s.nutritionChecks.length<=365&&s.nutritionChecks.every(r=>r&&date(r.date)&&typeof r.followed==='boolean'&&[1,2,3,4,5].includes(r.hunger)&&[1,2,3,4,5].includes(r.fatigue))&&new Set(s.nutritionChecks.map(r=>r.date)).size===s.nutritionChecks.length)&&(s.phases===undefined||Array.isArray(s.phases)&&s.phases.length<=52&&s.phases.every(r=>r&&date(r.from)&&date(r.to)&&r.to>=r.from&&goals.includes(r.goal)&&Number.isFinite(r.rate)&&(r.goal==='maintain'?r.rate===0:r.rate>=.1&&r.rate<=(r.goal==='gain'?.5:1))&&(Date.parse(r.to)-Date.parse(r.from))/86400000<=83)&&s.phases.every((r,i,a)=>a.every((v,j)=>i===j||r.to<v.from||r.from>v.to)))}
 function review(s,today){
  const phase=(s.phases||[]).find(r=>r.from<=today&&r.to>=today)||null;
  const weights=[...new Map((s.weigh||[]).filter(r=>r.date<=today).map(r=>[r.date,r])).values()].sort((a,b)=>a.date.localeCompare(b.date));
  const weeks=new Map();for(const r of weights){const w=week(r.date);if(!weeks.has(w))weeks.set(w,[]);weeks.get(w).push(r)}
  const averages=[...weeks].map(([w,rs])=>({week:w,count:rs.length,kg:rs.reduce((n,r)=>n+r.kg,0)/rs.length}));
  const result={phase,averages,latest:weights.at(-1)||null,delta:0,percent:null,action:'hold',suggested:null,note:'Choose a nutrition phase to get a weekly review.'};
  if(!phase)return result;
  const age=(Date.parse(today)-Date.parse(phase.from))/86400000;
  if(age>=((Date.parse(phase.to)-Date.parse(phase.from))/86400000)-6)return {...result,action:'review',note:'This phase ends soon. Review your progress and recovery before planning the next phase. A maintenance phase is available; no automatic calorie change.'};
  const start=week(today),required=[shift(start,-21),shift(start,-14),shift(start,-7)];
  if(s.lastNutritionAdjustment&&s.lastNutritionAdjustment>required[1])return {...result,note:'Your portions were adjusted recently. Keep them steady for two complete weeks after the change before considering another adjustment.'};
  const complete=required.map(w=>{const rs=weights.filter(r=>r.date>=w&&r.date<shift(w,7)&&r.date>=phase.from);return {week:w,count:rs.length,kg:rs.reduce((n,r)=>n+r.kg,0)/(rs.length||1)}});
  if(complete.some(r=>r.count<2))return {...result,note:'Collect at least two weigh-ins in each of three completed weeks within this phase. Single weigh-ins and the current partial week do not trigger changes.'};
  const recent=(s.nutritionChecks||[]).filter(r=>r.date>=shift(start,-14)&&r.date<start&&r.date>=phase.from);
  if([shift(start,-14),shift(start,-7)].some(w=>recent.filter(r=>r.date>=w&&r.date<shift(w,7)&&r.followed).length<5))return {...result,note:'Weight alone cannot tell whether portions need changing. Log following the plan on at least five days in each of the last two completed weeks before considering a calorie adjustment.'};
  const a=(complete[1].kg-complete[0].kg)/complete[0].kg*100,b=(complete[2].kg-complete[1].kg)/complete[1].kg*100;
  const percent=(a+b)/2,result2={...result,percent};
  if(recent.filter(r=>r.hunger>=4||r.fatigue>=4).length>=4)return {...result2,action:'review',note:'Repeated high hunger or fatigue: review recovery and consider maintenance. FUEL will not suggest a calorie cut.'};
  const target=phase.goal==='loss'?-phase.rate:phase.goal==='gain'?phase.rate:0,tolerance=phase.goal==='maintain'?.2:Math.max(.15,phase.rate*.3);
  if(Math.abs(percent-target)<=tolerance)return {...result2,note:'Your average weight trend is close to your selected pace. Keep portions steady.'};
  // Require both weekly changes to support the same adjustment, not one outlier.
  const delta=a<target-tolerance&&b<target-tolerance?100:a>target+tolerance&&b>target+tolerance?-100:0;
  const suggested=delta?Math.min(3500,Math.max(1500,s.cal+delta)):null;
  if(!delta)return {...result2,note:'The weekly changes are inconsistent. Keep portions steady and collect more data.'};
  if(suggested===s.cal)return {...result2,action:'review',note:'The suggested direction reaches the planner’s calorie limit. Review your goal rather than forcing another adjustment.'};
  return {...result2,delta,suggested,action:'adjust',note:'Two completed weekly changes support a '+(delta>0?'100 kcal increase':'100 kcal reduction')+'. This is a conservative app rule, not a measured energy requirement. Review and apply it yourself.'};
 }
 // Keep every recipe and ingredient. Increase existing protein-dense ingredients
 // while taking equivalent energy from lower-protein ingredients, within bounds.
 function resizeRecipe(r,kcal,protein,food){
  const base=Object.fromEntries(Object.entries(r.ingredients).map(([k,g])=>[k,g]));
  const total=Object.entries(base).reduce((n,[k,g])=>n+food[k][0]*g/100,0),scale=kcal/total;
  const ingredients=Object.fromEntries(Object.entries(base).map(([k,g])=>[k,Math.max(1,Math.floor(g*scale))]));
  const energy=()=>Object.entries(ingredients).reduce((n,[k,g])=>n+food[k][0]*g/100,0);
  const prot=()=>Object.entries(ingredients).reduce((n,[k,g])=>n+food[k][1]*g/100,0);
  const keys=Object.keys(base).filter(k=>food[k][0]>0),ratio=k=>food[k][1]/food[k][0];
  const sources=keys.filter(k=>food[k][1]>=8).sort((a,b)=>ratio(b)-ratio(a));
  for(let i=0;i<5000&&prot()<protein-.5;i++){
   const source=sources.find(k=>ingredients[k]<Math.max(1,Math.ceil(base[k]*scale*2)));
   const donor=keys.filter(k=>k!==source&&ratio(k)<ratio(source||keys[0])&&ingredients[k]>Math.max(1,Math.floor(base[k]*scale*.35))).sort((a,b)=>ratio(a)-ratio(b))[0];
   if(!source)break;
   if(energy()+food[source][0]/100<=kcal)ingredients[source]++;
   else if(donor)ingredients[donor]--;else break;
  }
  return {...r,ingredients};
 }
 function resizeWeek(w,cal,protein,food){
  const macros=r=>Object.entries(r.ingredients).reduce((n,[k,g])=>n+food[k][1]*g/100,0);
  const original=[w.b,w.l[0],w.d,w.s],sum=original.reduce((n,r)=>n+macros(r),0)||1;
  const shares=original.map(r=>macros(r)/sum),alloc=[.19,.40,.30,.11];
  return {...w,b:resizeRecipe(w.b,cal*alloc[0],protein*shares[0],food),l:w.l.map(r=>resizeRecipe(r,cal*alloc[1],protein*shares[1],food)),d:resizeRecipe(w.d,cal*alloc[2],protein*shares[2],food),s:resizeRecipe(w.s,cal*alloc[3],protein*shares[3],food)};
 }
 return {date,shift,week,valid,review,resizeWeek};
})();
