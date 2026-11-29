// node --max-old-space-size=8192 tools/build_759.mjs [输出目录]
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {loadTree,writeGil,findScriptLeaf} from './gil/gilwrite.mjs';
import {cloneField,asIdList,setChildList,textsOf,pairOf,pairValue,setPair,writeVarint} from './gil/gilread.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)), base='758_星穹叽米动画上架商城', title='759_星穹叽米动画优化';
const out=path.join(process.argv[2]||path.join(root,title),title+'.gil');
assert(!fs.existsSync(out),'目标已存在');
const g=loadTree(path.join(root,base,base+'_v8.gil'));
const field=(p,k)=>p?.sub?.find(v=>v.field===k);
const comp=(p,k)=>p.sub.filter(f=>f.field===505).map(f=>field(field(f,503),k)).find(Boolean);
const states=r=>field(comp(r.field,13),12).sub.filter(v=>v.field===501).map(v=>field(v,502));
const xy=(s,k)=>[0,1].map(i=>pairValue(pairOf(s,k),i));
const children=r=>asIdList(r.childList.payload,true).map(Number);
const stage=g.byName.get('econ.shop736.jimi.stage');
const groups=[1,2,3,4,5].map(n=>g.byName.get('econ.shop736.jimi.pose0'+n));
const byId=new Map(g.recs.map(r=>[r.id,r]));
const pools=groups.map(r=>children(r).map(id=>byId.get(id)));
const pool=pools.flat(), sourceN=pool.length;
const unit=Math.min(...pool.map(r=>xy(states(r)[0],505)[0]));
function geometry(r,slot=0){
  const s=states(r)[slot], [cx,cy]=xy(s,504), [w,h]=xy(s,505);
  return [cx-w/2,cy-h/2,w,h,Number(field(comp(r.field,84),502).num)];
}
const origins=pools.map(arr=>Math.min(...arr.map(r=>geometry(r)[0])));
const snap=x=>{const n=Math.round(x);assert(Math.abs(x-n)<0.0001,'网格偏移 '+x);return n;};
function gridRects(arr,origin,slot=0){return arr.map(r=>{const [x,y,w,h,c]=geometry(r,slot);return [snap((x-origin)/unit),snap(y/unit),snap(w/unit),snap(h/unit),c];});}
const raw=pools.map((arr,i)=>gridRects(arr,origins[i]));
const width=Math.max(...raw.flat().map(([x,,w])=>x+w)),height=80;
function raster(rects){const pixels=new Uint32Array(width*height);for(const [x,y,w,h,c] of rects){assert(x>=0&&y>=0&&x+w<=width&&y+h<=height&&w>0&&h>0&&c>0);for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){const k=j*width+i;assert.equal(pixels[k],0);pixels[k]=c;}}return pixels;}
const ref=raw.map(raster),layers=ref.map(p=>p.slice());
assert(Math.abs(origins[1]-origins[2])<0.00001);
const shared=new Uint32Array(width*height);
for(let i=0;i<shared.length;i++)if(layers[1][i]===layers[2][i]){shared[i]=layers[1][i];layers[1][i]=layers[2][i]=0;}
// 每种颜色独立选择横向或纵向划分，以及从角点扩张的矩形覆盖。所有候选均无重叠。
function pack(pixels){
 const best=new Map();
 for(const vertical of [false,true])for(const greedy of [false,true]){
  const w=vertical?height:width,h=vertical?width:height;
  const p=Uint32Array.from({length:w*h},(_,k)=>vertical?pixels[(k%w)*width+Math.floor(k/w)]:pixels[k]);
  const sets=new Map();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const c=p[y*w+x];if(!c)continue;
   let span=w-x,bw=1,bh=1;
   for(let row=y;row<h;row++){
    let run=0;while(run<span&&p[row*w+x+run]===c)run++;
    if(!run||(!greedy&&row>y&&run<span))break;
    span=run;const rows=row-y+1;if(span*rows>=(bw*bh)){bw=span;bh=rows;}
   }
   for(let j=y;j<y+bh;j++)p.fill(0,j*w+x,j*w+x+bw);
   if(!sets.has(c))sets.set(c,[]);
   sets.get(c).push(vertical?[y,x,bh,bw,c]:[x,y,bw,bh,c]);
  }
  for(const [c,rs] of sets)if(!best.has(c)||best.get(c).length>rs.length)best.set(c,rs);
 }
 const rs=[...best.values()].flat();assert.deepEqual(raster(rs),pixels);return rs;
}
const chunks=[...layers,shared].map(pack);
console.log('图元',pools.map(a=>a.length),'→',chunks.map(a=>a.length));
const before=g.src.length;
function walk(fields,fn){for(const f of fields){fn(f);if(f.sub)walk(f.sub,fn);}}
const used=new Set();walk(g.tree,f=>{if(f.wt===0)used.add(Number(f.num));});let next=1073950000;
function newGroup(name,parent){
 while(used.has(next))next++;const id=next++,proto=groups[0],f=cloneField(proto.field),old=writeVarint(proto.id);
 walk(f.sub,v=>{if(v.wt===0&&Number(v.num)===proto.id)v.num=BigInt(id);else if(!v.sub&&v.wt===2&&v.payload?.equals(old)){v.payload=writeVarint(id);v.len=v.payload.length;}});
 const names=textsOf(f.sub,[]).filter(v=>v.payload.toString()===proto.name);assert.equal(names.length,1);names[0].payload=Buffer.from(name);names[0].len=names[0].payload.length;
 field(f,504).num=BigInt(parent.id);stage.holder.push(f);return {field:f,id,name,childList:field(f,503)};
}
const motion=newGroup('econ.shop736.jimi.motion759',stage), common=newGroup('shared759',motion);
const stageKids=children(stage).filter(id=>!groups.some(r=>r.id===id));setChildList(stage.childList,[...stageKids,motion.id]);
const parts=[...groups,common];setChildList(motion.childList,parts.map(r=>r.id));
let cursor=0;
for(const [i,r] of parts.entries()){
 field(r.field,504).num=BigInt(motion.id);for(const s of states(r))setPair(pairOf(s,504),0,0);
 const ids=[],origin=origins[i===5?1:i];
 for(const [x,y,w,h,c] of chunks[i]){
  const leaf=pool[cursor++];assert(leaf,'图元未减少');field(leaf.field,504).num=BigInt(r.id);ids.push(leaf.id);
  field(comp(leaf.field,84),502).num=BigInt(c);
  for(const s of states(leaf)){setPair(pairOf(s,504),origin+(x+w/2)*unit,(y+h/2)*unit);setPair(pairOf(s,505),w*unit,h*unit);}
 }
 setChildList(r.childList,ids);
}
const remove=new Set(pool.slice(cursor).map(r=>r.field));for(let i=stage.holder.length-1;i>=0;i--)if(remove.has(stage.holder[i]))stage.holder.splice(i,1);
const script=findScriptLeaf(g),src=script.buf.toString();const section=src.match(/-- JIMI758 V8 BEGIN[\s\S]*?-- JIMI758 V8 END/)[0];
const clock=section.slice(section.indexOf('  local t=j8.t'),section.indexOf('  local c=j8.groups')).replace('j8.t','a.t');
const curves=section.slice(section.indexOf('  local wave='),section.indexOf('  c:SetAnchoredPosition'));
const anchor=section.match(/c:SetAnchoredPosition\(([-.\d]+),-52/)[1];
const player=`-- JIMI759 BEGIN
local a={}
local function sync_jimi_anim758(dt)
  local session=Murdoku.current()
  local ctrl=session and session.controller
  if not ctrl or ctrl.screen~='shop' or ctrl.econ_pick~='jimi' then
    if a.stage then a.stage:SetVisible(false); a={} end
    return
  end
  if not a.stage or a.gen~=adapter._lookup_gen then
    local stage=adapter:find('econ.shop736.jimi.stage')
    local motion=stage and stage:GetChild('econ.shop736.jimi.motion759')
    local common=motion and motion:GetChild('shared759')
    if not common then return end
    local parts={}
    for i=1,5 do
      parts[i]=motion:GetChild('econ.shop736.jimi.pose0'..i)
      if not parts[i] then return end
    end
    for _,c in ipairs(stage:GetChildren()) do c:SetVisible(false) end
    for _,c in ipairs(parts) do c:SetVisible(false) end
    common:SetActive(true); common:SetVisible(false)
    motion:SetActive(true); motion:SetVisible(true); stage:SetActive(true); stage:SetVisible(true)
    a={stage=stage,motion=motion,common=common,parts=parts,gen=adapter._lookup_gen,t=0,shared=false}
  else
    a.t=(a.t+math.max(0,tonumber(dt) or 0))%10
  end
${clock}  if pose~=a.pose then
    if a.pose then a.parts[a.pose]:SetVisible(false) end
    local shared=pose==2 or pose==3
    if shared~=a.shared then a.common:SetVisible(shared); a.shared=shared end
    a.parts[pose]:SetActive(true); a.parts[pose]:SetVisible(true); a.pose=pose
  end
${curves}  if lift~=a.lift then a.motion:SetAnchoredPosition(${anchor},-52+lift); a.lift=lift end
  if wave~=a.wave then a.motion:SetLocalScale(1-0.006*wave,1+0.012*wave,1); a.wave=wave end
  if tilt~=a.tilt then a.motion:SetLocalRotation(0,0,tilt); a.tilt=tilt end
end
-- JIMI759 END`;
script.field.payload=Buffer.from(src.replace(section,player).replaceAll('v758_v8 / 星穹叽米五姿态动画','v759 / 星穹叽米动画优化'));
writeGil(g,out,{label:'759',expectMarker:'v759',expectRecs:g.recs.length-remove.size+2,assert(disk){
 assert(findScriptLeaf(disk).buf.equals(script.field.payload));const lookup=new Map(disk.recs.map(r=>[r.id,r]));
 const readPart=(part,origin,slot)=>{const r=lookup.get(part.id);assert.equal(r.parentId,motion.id);return gridRects(children(r).map(id=>{const leaf=lookup.get(id);assert.equal(leaf.parentId,r.id);return leaf;}),origin,slot);};
 for(let i=0;i<5;i++)for(let slot=0;slot<4;slot++){
  const rects=readPart(parts[i],origins[i],slot);if(i===1||i===2)rects.push(...readPart(common,origins[i],slot));assert.deepEqual(raster(rects),ref[i]);
 }
 assert(disk.src.length<before);console.log('五姿态 × 四个布局槽逐像素 ARGB 一致',sourceN,cursor,before,disk.src.length);
}});
