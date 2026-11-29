import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadTree,writeGil,findScriptLeaf} from './gil/gilwrite.mjs';
import {asIdList,pairOf,pairValue,setPair,setChildList} from './gil/gilread.mjs';
const title='759_星穹叽米动画优化',dir=fileURLToPath(new URL('../'+title+'/',import.meta.url));
const breathCycle=process.argv.includes('--breath-cycle');
const bakedFlap=breathCycle || process.argv.includes('--baked-flap');
const sideCycle=bakedFlap || process.argv.includes('--side-cycle');
const lowerSpread=sideCycle || process.argv.includes('--lower-spread');
const unifiedRig=lowerSpread || process.argv.includes('--unified-rig');
const naturalMotion=unifiedRig || process.argv.includes('--natural-motion');
const referenceMotion=naturalMotion || process.argv.includes('--reference-motion');
const boardMode=referenceMotion || process.argv.includes('--board10');
const boardName='叽米_单翼遮喙_动线审稿10_羽尖上扬.json';
const board=boardMode?path.join(dir,naturalMotion?'': '../..',boardName):null;
const framesFile=boardMode&&process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2]+'.npy':null;
const wholeLift=process.argv.includes('--whole-lift');
const releaseFan=process.argv.includes('--release-fan'), version=breathCycle?'v19':bakedFlap?'v18':sideCycle?'v17':lowerSpread?'v16':unifiedRig?'v15':naturalMotion?'v14':referenceMotion?'v13':boardMode?'v12':wholeLift?'v11':releaseFan?'v10':'v9';
const out=path.join(dir,title+'_'+version+'.gil');assert(!fs.existsSync(out));
const g=loadTree(path.join(dir,title+'_v8.gil')),by=new Map(g.recs.map(r=>[r.id,r]));
const F=(f,k)=>f?.sub?.find(s=>s.field===k),comp=(r,k)=>r.field.sub.filter(s=>s.field===505).map(s=>F(F(s,503),k)).find(Boolean);
const states=r=>F(comp(r,13),12).sub.filter(s=>s.field===501).map(s=>F(s,502));
const xy=(s,k)=>[0,1].map(i=>pairValue(pairOf(s,k),i));
const kids=r=>asIdList(r.childList.payload,true).map(Number);
const fold=g.byName.get('jimi759.leftFeathers'),front=g.byName.get('jimi759.faceWing'),back=g.byName.get('jimi759.backWing'),poster=by.get(fold.parentId);
const script=findScriptLeaf(g),lua=script.buf.toString(),pattern=/-- JIMI759 BEGIN[\s\S]*?-- JIMI759 END/;
const unit=+lua.match(pattern)[0].match(/local unit=([\d.]+)/)[1];
const [ox,oy]=xy(states(front)[0],504),left=ox-16*unit,top=oy+51*unit;
const leaves=kids(poster).filter(id=>![front.id,back.id,fold.id].includes(id)).concat(kids(fold)).map(id=>by.get(id));
const foldIndices=[],body=leaves.map((r,i)=>{let [x,y]=xy(states(r)[0],504);const [w,h]=xy(states(r)[0],505);if(r.parentId===fold.id){foldIndices.push(i);const [dx,dy]=xy(states(fold)[0],504);x+=dx;y+=dy}return [(x-w/2-left)/unit,(top-y-h/2)/unit,w/unit,h/unit].map(Math.round).concat(Number(F(comp(r,84),502).num))});
const review=path.join(dir,fs.readdirSync(dir).find(n=>n.includes('审稿06')&&n.endsWith('.json')));
const p=spawnSync('python',['-B',fileURLToPath(new URL('wing_759_v9.py',import.meta.url))],{input:JSON.stringify({review,foldIndices,body,releaseFan,wholeLift,board,framesFile,referenceMotion,naturalMotion,unifiedRig,lowerSpread,sideCycle,bakedFlap}),encoding:'utf8',maxBuffer:64<<20});if(p.status!==0)throw Error(p.stderr||String(p.error));
const {off,frames,peak,maxSilhouetteDelta}=JSON.parse(p.stdout);assert(peak<=1960,'两组图元容量不足');const subset=off.map(i=>leaves[i]).filter(r=>r.parentId===poster.id);const moved=new Set(subset.map(r=>r.id));
for(const r of subset){F(r.field,504).num=BigInt(back.id);for(const [k,s] of states(r).entries()){const [x,y]=xy(s,504),[dx,dy]=xy(states(back)[k],504);setPair(pairOf(s,504),x-dx,y-dy)}}
setChildList(back.childList,subset.map(r=>r.id));setChildList(poster.childList,kids(poster).filter(id=>!moved.has(id)));
// 同一位置与尺寸优先保留原控件，即使颜色变化也只写颜色。
const hex=(x,n)=>{assert(Number.isInteger(x)&&x>=0&&x<16**n);return x.toString(16).padStart(n,'0')};
let prev=new Map();const pictures=[],indices=[];
for(const rows of frames){const slots=Array(peak),now=new Map(),pending=[];for(const [x,y,w,h,c] of rows){const geom=[x+64,y,w,h].map(v=>hex(v,2)).join(''),val=geom+hex(c,8);if(prev.has(geom)){let i=prev.get(geom);slots[i]=val;now.set(geom,i)}else pending.push([geom,val])}let k=0;for(const [key,val] of pending){while(slots[k])k++; slots[k]=val;now.set(key,k++)}prev=now;const str=Array.from(slots,x=>x||'0000000000000000').join('');let i=pictures.indexOf(str);if(i<0){i=pictures.length;pictures.push(str)}indices.push(i+1)}
// 常规切帧直接应用变化的槽位；跨帧从最近快照合并到目标，只提交最终值。
const period=frames.length-1, stride=16, blank='0000000000000000';
// 主动作栅格的末帧与原身侧控件相同，直接接 1 秒小扇翼、2 秒停留。
const smallFlapFrames=bakedFlap?0:30, pauseFrames=60;
// v19 在扇翼结束后用原贴身控件播放 v5 的一轮呼吸，随后静止。
const breathStart=period+smallFlapFrames, breathFrames=breathCycle?90:0;
const cycleFrames=period+(sideCycle?smallFlapFrames+breathFrames+pauseFrames:0);
const patches=[],snapshots=[];
if(unifiedRig){
 for(let f=0;f<period;f++){
  const prev=pictures[indices[(f+period-1)%period]-1], next=pictures[indices[f]-1];
  let delta='';
  for(let slot=0;slot<peak;slot++){
   const pos=slot*16,row=next.slice(pos,pos+16);
   if(row!==prev.slice(pos,pos+16)) delta+=hex(slot+1,3)+row;
  }
  patches.push(delta);
  if(f%stride===0)snapshots.push(next);
 }
}
const sparseData=`local patches={'${patches.join("','")}'}\nlocal snapshots={'${snapshots.join("','")}'}\n`;
const sparseDisplay=`local function apply(i,row)
 local old=cache[i] or '${blank}'
 if row==old then return end
 local c=pool[i]
 if row=='${blank}' then show(c,false)
 else
  local w,h=tonumber(row:sub(5,6),16),tonumber(row:sub(7,8),16)
  if old=='${blank}' or row:sub(5,8)~=old:sub(5,8) then c:SetSizeDelta(w*unit,h*unit) end
  if old=='${blank}' or row:sub(1,8)~=old:sub(1,8) then c:SetAnchoredPosition((tonumber(row:sub(1,2),16)-80+w/2)*unit,(51-tonumber(row:sub(3,4),16)-h/2)*unit) end
  if old=='${blank}' or row:sub(9)~=old:sub(9) then c.imageColor=tonumber(row:sub(9),16) end
  if old=='${blank}' then show(c,true) end
 end
 cache[i]=row
end
local function applyFrameDelta(f,pending)
 local data=patches[f+1]
 for p=1,#data,19 do
  local i=tonumber(data:sub(p,p+2),16);local row=data:sub(p+3,p+18)
  if pending then pending[i]=row else apply(i,row) end
 end
end
local function display(f)
 if f==last then return end
 if last and f==(last+1)%${period} then applyFrameDelta(f)
 else
  local pending={};local first=f-f%${stride}
  local gap=last and (f-last)%${period}
  if gap and gap<=4 then
   for k=1,gap do applyFrameDelta((last+k)%${period},pending) end
  else
   local snap=snapshots[1+math.floor(first/${stride})]
   for i=1,#pool do pending[i]=snap:sub(i*16-15,i*16) end
   for k=first+1,f do applyFrameDelta(k,pending) end
  end
  for i,row in pairs(pending) do apply(i,row) end
 end
 last=f
end`;
const player=`-- JIMI759 BEGIN
do
${unifiedRig?sparseData:`local pictures={'${pictures.join("','")}'}\nlocal seq={${indices}}`}
local unit=${unit}
local stage,poster,fold,still,patch,pool,root,overflow,gen,cache,active,elapsed,failed,breath,flap,last
local function show(c,b) if c then c:SetVisible(b); c:SetActive(b) end end
local function center(c) c:SetAnchorMin(.5,.5);c:SetAnchorMax(.5,.5);c:SetPivot(.5,.5) end
local function release() if root then game.DestroyClientUIControl(root) end;root=nil;overflow=nil;pool=nil;cache=nil end
local function build()
 if not root then root=assert(game.InstantiateClientUIControl(1073742330,patch));show(root,false);center(root);root:SetAnchoredPosition(0,0);pool={};cache={} end
 for i=#pool+1,math.min(#pool+32,${peak}) do
  if i==961 then overflow=assert(game.InstantiateClientUIControl(1073742330,root));center(overflow);overflow:SetAnchoredPosition(0,0);show(overflow,true) end
  local c=assert(game.InstantiateClientUIControl(1073742357,overflow or root));pool[i]=c;center(c);c:SetImage(Enum.ImageSource.StaticReference,100001);c.imageType=Enum.ImageType.Stretch;show(c,false)
 end
end
${unifiedRig?sparseDisplay:`local function display(n)
 if n==last then return end
 local str=pictures[n];for i,c in ipairs(pool) do
  local start=(i-1)*16;local row=str:sub(start+1,start+16);local old=cache[i]
  if old~=row then
   if row=='0000000000000000' then if old then show(c,false) end
   else
    local w=tonumber(row:sub(5,6),16);local h=tonumber(row:sub(7,8),16)
    if not old or row:sub(5,8)~=old:sub(5,8) then c:SetSizeDelta(w*unit,h*unit) end
    if not old or row:sub(1,8)~=old:sub(1,8) then c:SetAnchoredPosition((tonumber(row:sub(1,2),16)-80+w/2)*unit,(51-tonumber(row:sub(3,4),16)-h/2)*unit) end
    if not old or row:sub(9)~=old:sub(9) then c.imageColor=tonumber(row:sub(9),16) end
    if not old or old=='0000000000000000' then show(c,true) end
   end
   cache[i]=row
  end
 end;last=n
end`}
local function tick(dt)
 if gen~=adapter._lookup_gen then jimiStop();jimiOpen();return end
 if not poster then return end
 elapsed=${boardMode?'elapsed+math.max(0,tonumber(dt) or 0)':'(elapsed+math.max(0,tonumber(dt) or 0))%12'}
 if elapsed>=${boardMode?0:2.8} and not failed and (not pool or #pool<${peak}) then
  local ok=pcall(build);if not ok then release();failed=true elseif #pool<${peak} then elapsed=${boardMode?'0':'math.min(elapsed,4)'} ${boardMode?'else elapsed=0':''} end
 end
 local f=${boardMode?'math.floor(elapsed*30+1e-7)%'+cycleFrames:'math.floor((elapsed-4)*30+1e-7)'};local on=pool and #pool==${peak} and f>=0 and f<=${sideCycle?period-1:frames.length-1} or false
 if on then display(${unifiedRig?'f':'seq[f+1]'}) end
 if active~=on then show(root,on);show(fold,not on);show(still,not on);active=on end
 ${breathCycle?'':'local clock=math.floor(elapsed*12)'}
 ${bakedFlap?'':`${sideCycle?`local phase=0
 if pool and #pool==${peak} and f>=${period} and f<${period+smallFlapFrames} then
  phase=math.floor((f-${period})*12/${smallFlapFrames})
 end`:`local phase=clock%72-23;if on or phase<1 or phase>=12 then phase=0 end`}
 if phase~=flap then fold:SetLocalScale(1+.11*(1-math.cos(phase*math.pi/6)),1,1);flap=phase end`}
 ${breathCycle?`local step=0
 if f>=${breathStart} and f<${breathStart+breathFrames} then
  step=math.floor((f-${breathStart})*12/30)
 end`:'local step=clock%36'}
 if step~=breath then local b=(1-math.cos(step*math.pi/18))*.5;poster:SetLocalScale(1-.004*b,1+.012*b,1);breath=step end
end
jimiStop=function()
 jimiTick=nil;if gen==adapter._lookup_gen then show(stage,false);release();show(still,true);show(fold,true);show(patch,false);if fold then fold:SetLocalScale(1,1,1) end;if poster then poster:SetLocalScale(1,1,1) end else root=nil;overflow=nil;pool=nil;cache=nil end
 stage=nil;poster=nil;fold=nil;still=nil;patch=nil
end
jimiOpen=function()
 gen=adapter._lookup_gen;stage=adapter:find('econ.shop736.jimi.stage');poster=stage and stage:GetChild('econ.shop736.jimi.pose01');fold=poster and poster:GetChild('jimi759.leftFeathers');still=poster and poster:GetChild('jimi759.backWing');patch=poster and poster:GetChild('jimi759.faceWing');elapsed=0;active=false;failed=false;last=nil;flap=0;breath=0
 if fold and still and patch then show(still,true);show(fold,true);show(patch,true);show(poster,true);show(stage,true) else poster=nil end;jimiTick=tick
end
end
-- JIMI759 END`;
assert(lua.includes("if page=='shop' and ctrl.econ_pick=='jimi' and not ctrl.shop_confirm then"));script.field.payload=Buffer.from(lua.replace(pattern,()=>player).replaceAll('v759_v8 /','v759_'+version+' /'));
writeGil(g,out,{label:'759_'+version,expectRecs:g.recs.length,expectMarker:'v759',assert(d){assert(findScriptLeaf(d).buf.equals(script.field.payload));assert.deepEqual(kids(d.byName.get(back.name)),subset.map(r=>r.id));if(process.argv[2]&&!process.argv[2].startsWith('--'))fs.writeFileSync(process.argv[2],findScriptLeaf(d).buf.toString().match(pattern)[0])}});
console.log(JSON.stringify({peak,frames:frames.length,distinct:pictures.length,slotVisits:unifiedRig?patches.reduce((n,s)=>n+s.length/19,0):undefined,maxSilhouetteDelta,bytes:fs.statSync(out).size}));