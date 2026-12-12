import {pathToFileURL} from "node:url";
import {createWorld} from "../kernel.js";
import {advanceRegion,standings} from "../region.js";

export function compete({count=4,days=365,seed=2026}={}) {
  if(![count,days,seed].every(Number.isSafeInteger)||count<2||count>32||days<1||days>10000)throw Error("Invalid tournament settings");
  const town=createWorld(seed);
  for(let day=0;day<days;day++) advanceRegion(town,count);
  return standings(town).map(({seed,population,health,missed,bought,sold,net,margin,welfare})=>
    ({seed,population,health,missed,bought,sold,net,margin,welfare}))
    .sort((a,b)=>b.health-a.health || a.missed-b.missed || b.welfare-a.welfare);
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  console.table(compete({days:Number(process.argv[2]||365),count:Number(process.argv[3]||4),seed:Number(process.argv[4]||2026)}));
