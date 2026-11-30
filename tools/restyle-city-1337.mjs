import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { Script } from "node:vm";

// Apply to the unpacked assets/web directory from KruglyKvartal-1.33.7.apk.
const root = process.argv[2];
if (!root || !existsSync(join(root, "city-world.js"))) throw Error("Expected the 1.33.7 assets/web directory.");
const names = ["city.js","city-objects.js","interface.css","index.html","language.js"];
const files = Object.fromEntries(names.map(name => [name, readFileSync(join(root,name),"utf8")]));
if (!files["city.js"].includes("function findAffordable()")) throw Error("Expected the 1.33.7 upgrade system.");
function edit(name, anchor, addition) {
  if (!files[name].includes(anchor)) throw Error("Missing source anchor: "+anchor);
  files[name] = files[name].replace(anchor, () => addition);
}

function paintRiverLandscape(dark) {
  // Cache with the ground pass. The simulation still owns the river and bridge sites.
  const {left,right,top,bottom}=world.bounds;
  ctx.save();
  ctx.beginPath();
  let visible=false;
  for (let row=top;row<bottom;row++) {
    for (const axis of gardenWorld.riverAxes) {
      const middle=gardenWorld.riverCenter(axis,row+.5);
      for (let col=Math.max(left,Math.floor(middle)-3);col<Math.min(right,Math.ceil(middle)+3);col++) {
        if (!gardenWorld.water(world,row*side+col)) continue;
        const corners=[[col,row],[col+1,row],[col+1,row+1],[col,row+1]].map(p=>project(...p));
        if (corners.every(p=>p[0]<0)||corners.every(p=>p[0]>width)||corners.every(p=>p[1]<0)||corners.every(p=>p[1]>height)) continue;
        ctx.moveTo(...corners[0]);
        for (const p of corners.slice(1)) ctx.lineTo(...p);
        ctx.closePath(); visible=true;
      }
    }
  }
  if (!visible) {ctx.restore();return;}
  ctx.clip();
  const channelWidth = row => .99+.09*Math.sin(row*.68)+.07*Math.cos(row*.43);
  for (const axis of gardenWorld.riverAxes) {
    const rows=Array.from({length:(bottom-top)*4+1},(_,i)=>top+i/4);
    function bank(row,fraction) {
      return project(gardenWorld.riverCenter(axis,row)+fraction*channelWidth(row),row);
    }
    for (const [fraction,color] of [[1.45,dark?"#57684f":"#a9b97c"],[1.19,dark?"#82765d":"#d9c697"],[1.05,dark?"#517d80":"#99c8c5"],[.92,dark?"#375f72":"#77a9c2"],[.74,dark?"#335b70":"#70a2bd"]]) {
      ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(...bank(rows[0],fraction));
      for(const row of rows.slice(1)) ctx.lineTo(...bank(row,fraction));
      for(let i=rows.length-1;i>=0;i--) ctx.lineTo(...bank(rows[i],-fraction));
      ctx.closePath();ctx.fill();
    }
    ctx.beginPath();
    for(let i=1;i<rows.length;i+=2) {
      const row=rows[i], drift=Math.sin(i*137.23+axis)*.7;
      const a=bank(row,drift), b=bank(row+.12,drift+.032);
      ctx.moveTo(...a);ctx.lineTo(...b);
    }
    ctx.strokeStyle=dark?"#b0cecb69":"#e8f5e6a6";ctx.lineWidth=Math.max(.65,size()*.017);ctx.stroke();
  }
  ctx.restore();
}

edit("city.js","  function paintRoadNetwork(roads, dark, detail) {",paintRiverLandscape.toString()+"\n  function paintRoadNetwork(roads, dark, detail) {\n    paintRiverLandscape(dark);");
edit("city.js",'for (const [level,paths] of groups) fillRoads(paths,asphaltTexture,roadWidth(level));',
'for (const [level,paths] of groups) {\n      fillRoads(paths,level>=3 ? (dark?"#3b4144":"#686361") : asphaltTexture,roadWidth(level));\n      if (level>=4) fillRoads(paths,dark?"#656c4f":"#a8b57c",.034);\n    }');
edit("city-objects.js",'        clinic(ctx,x+8,y+4,dark);',[
'        clinic(ctx,x+8,y+4,dark);',
'        const porch=["#afa88e","#d5ceb0","#eee6c9"];',
'        for (const dx of [2,9,16]) prism(ctx,x+dx,y+14,1.3,.65,9,porch);',
'        prism(ctx,x+9,y+5,10,4,2,porch);'].join("\n"));
edit("language.js",'ru: { renewTool:', 'ru: { manageProperty:"Управление", changeProperty:"Постройка", plotArea:"Участок", renewTool:');
edit("language.js",'en: { renewTool:', 'en: { manageProperty:"Management", changeProperty:"Construction", plotArea:"Footprint", renewTool:');
edit("index.html",'    <canvas id="city-house-image"',[
'    <div id="property-pages" role="group">',
'      <button class="button" id="property-manage" type="button" aria-pressed="true" data-i18n="manageProperty">Управление</button>',
'      <button class="button" id="property-change" type="button" aria-pressed="false" data-i18n="changeProperty">Постройка</button>',
'    </div>',
'    <canvas id="city-house-image"'].join("\n"));
edit("city.js","  function renderHouse() {",[
'  function propertyPage(editing) {',
'    houseDialog.dataset.page=editing?"build":"manage";',
'    get("property-change").setAttribute("aria-pressed",String(editing));',
'    get("property-manage").setAttribute("aria-pressed",String(!editing));',
'  }',
'  get("property-change").onclick=()=>propertyPage(true);',
'  get("property-manage").onclick=()=>propertyPage(false);',
'  function renderHouse() {'].join("\n"));
edit("city.js","    upgradeTile = building.owner;",'    propertyPage(tool==="renew");\n    upgradeTile = building.owner;');
edit("city.js",'get("city-house-title").textContent = buildingName(building);','get("city-house-title").textContent = buildingName(building)+" · "+(building.size??1)+"×"+(building.size??1);');
files["interface.css"] += [
'#city { --city-panel:#f6f0df;--city-control:#fffaf0;--city-outline:#786951;--city-selected:#9f4d35;--city-selected-ink:white; }',
'#city .city-tools,#city .city-map-controls,#city #open-goals {border:2px solid var(--city-outline);border-radius:16px;box-shadow:0 2px 0 #4335274d;}',
'#city .city-tools .button[aria-pressed=true]{background:var(--city-selected);color:var(--city-selected-ink)}',
'#property-pages{grid-column:1/-1;display:flex;gap:.35rem;margin:.25rem 0;} #property-pages button{flex:1;min-height:44px;}',
'#property-pages button[aria-pressed=true]{background:#954930;color:white;}',
'#city-house[data-page=manage] #city-house-action{display:none;}',
'#city-house[data-page=build] #city-house-image{max-height:100px;object-fit:contain;}',
'@media(orientation:landscape) and (min-width:580px){#city-house[open]{position:fixed;inset:12px 12px 12px auto;margin:auto 0;width:min(38vw,450px);max-height:calc(100dvh - 24px);overflow:auto;}#city-house::backdrop{background:#211b1429;}}'
].join("\n");
for (const name of names.filter(n=>n.endsWith(".js"))) new Script(files[name]);
for (const name of names) writeFileSync(join(root,name),files[name]);
