// 从 v7 原位更新详情预览。后翼插槽在身体之前，肩部补片与前翼插槽在身体之后。
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadTree,writeGil,findScriptLeaf} from './gil/gilwrite.mjs';
import {cloneField,asIdList,setChildList,writeVarint,pairOf,pairValue,setPair} from './gil/gilread.mjs';
const title='759_星穹叽米动画优化',dir=fileURLToPath(new URL('../'+title+'/',import.meta.url));
const input=path.join(dir,title+'_v7.gil'),out=path.join(dir,title+'_v8.gil');assert(!fs.existsSync(out));
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
const pack=read('759_十帧共用图元_精简01.json'),review=read('759_v8_单翼遮喙_关键帧审稿06_K5局部补羽.json');
const g=loadTree(input), by=new Map(g.recs.map(r=>[r.id,r]));
const field=(f,k)=>f?.sub?.find(v=>v.field===k),comp=(r,k)=>r.field.sub.filter(v=>v.field===505).map(v=>field(field(v,503),k)).find(Boolean);
const states=r=>field(comp(r,13),12).sub.filter(v=>v.field===501).map(v=>field(v,502));
const ids=r=>asIdList(r.childList.payload,true).map(Number),xy=(s,k)=>[0,1].map(i=>pairValue(pairOf(s,k),i));
const face=g.byName.get('jimi759.faceWing'),fold=g.byName.get('jimi759.leftFeathers'),poster=by.get(face.parentId);
const unit=pack.stageGridUnit,left=xy(states(fold)[0],504)[0]-16*unit;
const top=Math.max(...ids(poster).filter(i=>i!==fold.id&&i!==face.id).map(i=>{const s=states(by.get(i))[0];return xy(s,504)[1]+xy(s,505)[1]/2}));
const pivot=[16,51],X=left+pivot[0]*unit,Y=top-pivot[1]*unit;
const old=ids(face),remove=new Set(old.map(id=>by.get(id).field));
for(let i=face.holder.length-1;i>=0;i--)if(remove.has(face.holder[i]))face.holder.splice(i,1);
function walk(f,fn){fn(f);f.sub?.forEach(s=>walk(s,fn))}
const used=new Set();g.tree.forEach(f=>walk(f,s=>{if(s.wt===0)used.add(Number(s.num))}));let id=1074010000;while(used.has(id))id++;
const backField=cloneField(face.field);walk(backField,s=>{if(s.wt===0&&Number(s.num)===face.id)s.num=BigInt(id);else if(!s.sub&&s.payload?.equals(writeVarint(face.id))){s.payload=writeVarint(id);s.len=s.payload.length}else if(!s.sub&&s.payload?.equals(Buffer.from(face.name))){s.payload=Buffer.from('jimi759.backWing');s.len=s.payload.length}});
face.holder.push(backField);const back={id,field:backField,childList:field(backField,503)};
for(const r of [face,back]){setChildList(r.childList,[]);for(const s of states(r))setPair(pairOf(s,504),X,Y)}
setChildList(poster.childList,[id,...ids(poster)]);
const clips=review.lift.map(([x,y,w,h,c])=>[Math.max(0,x),Math.max(48,y),Math.min(16,x+w),Math.min(72,y+h),c]).filter(([x,y,r,b])=>r>x&&b>y).map(([x,y,r,b,c])=>[x,y,r-x,b-y,c]);
function rows(k){const [,dx,dy]=pack.frames[k].find(([n])=>n===k);return pack.layers[k].map(i=>{const [mat,x,y,w,h,rot,c]=pack.primitives[i];assert(mat===100001&&rot===0);return [x+dx,y+dy,w,h,c]})}
const sets=[rows('K2'),clips,rows('K4'),rows('K5')];
const colors=[...new Set(sets.flat().map(r=>r[4]))];
const hex=(v,n)=>{assert(Number.isInteger(v)&&v>=0&&v<16**n);return v.toString(16).padStart(n,'0')};
const data=sets.map(rs=>rs.map(([x,y,w,h,c])=>[hex(x+64,2),hex(y,2),hex(w,2),hex(h,2),hex(colors.indexOf(c),4)].join('')).join(''));
const player=`-- JIMI759 BEGIN
do
local stage,poster,fold,back,front,gen,groups
local elapsed,cursor,offset,ready,failed,last,mode,flap,breath
local colors={${colors}}
local data={'${data.join("','")}'}
local unit=${unit}
local function show(c,on) if c then c:SetActive(on);c:SetVisible(on) end end
local function center(c) c:SetAnchorMin(.5,.5);c:SetAnchorMax(.5,.5);c:SetPivot(.5,.5) end
local function create(id,p) return assert(game.InstantiateClientUIControl(id,p)) end
local function release()
  if groups then for _,c in ipairs(groups) do game.DestroyClientUIControl(c) end end
  groups=nil
end
local function build()
  if not groups then
    groups={}
    for i=1,4 do
      local c=create(1073742330,i==1 and back or front);groups[i]=c
      show(c,false);center(c);c:SetAnchoredPosition(0,0)
    end
  end
  for _=1,32 do
    local str=data[cursor]; if not str then ready=true;return end
    local function num(i,j) return tonumber(str:sub(offset+i,offset+j),16) end
    local x,y,w,h,col=num(0,1)-64,num(2,3),num(4,5),num(6,7),num(8,11)
    local c=create(1073742357,groups[cursor]);center(c);c:SetImage(Enum.ImageSource.StaticReference,100001)
    c.imageType=Enum.ImageType.Stretch;c.imageColor=colors[1+col];c:SetSizeDelta(w*unit,h*unit)
    c:SetAnchoredPosition((x+w/2-16)*unit,(51-y-h/2)*unit);show(c,true)
    offset=offset+12;if offset>#str then cursor=cursor+1;offset=1 end
  end
end
local function smooth(x) return x*x*(3-2*x) end
local function mix(a,b,t) return a+(b-a)*t end
local function pose(which,x,y,sx,sy,angle)
  if mode~=which then
    if mode and mode>0 then show(groups[mode],false) end
    if (mode==0)~=(which==0) then show(fold,which==0);show(groups[2],which~=0) end
    if which>0 then show(groups[which],true) end
    mode=which
  end
  if which>0 then local c=groups[which];c:SetAnchoredPosition(x*unit,-y*unit);c:SetLocalScale(sx,sy,1);c:SetLocalRotation(0,0,-angle) end
end
local function gesture(f)
  if f<0 or f>=90 then if mode~=0 then pose(0) end;return end
  if f<12 then local t=smooth(f/12);pose(1,0,0,mix(.24,1,t),mix(.76,1,t),mix(-54,0,t))
  elseif f<22 then local t=smooth((f-12)/10);pose(1,0,0,mix(1,.11,t),1,mix(0,-12,t))
  elseif f<33 then local t=smooth((f-22)/11);pose(3,-.179*t,.099*t,mix(.11,.981446,t),mix(1,.981446,t),mix(8,45.0343,t))
  elseif f<46 then local t=smooth((f-33)/13);pose(3,-.179*(1-t),.099*(1-t),mix(.981446,1,t),mix(.981446,1,t),45.0343*(1-t))
  elseif f<=65 then if last~=46 and (last==nil or last<46 or last>65) then pose(3,0,0,1,1,0) end
  elseif f<76 then local t=smooth((f-65)/11);pose(3,0,0,mix(1,.73,t),mix(1,.96,t),64*t)
  elseif f<84 then local t=smooth((f-76)/8);pose(4,0,0,mix(.84,1,t),1,mix(-11,0,t))
  else local t=smooth((f-84)/6);pose(4,0,0,mix(1,.52,t),mix(1,.83,t),8*t) end
end
local function tick(dt)
  if gen~=adapter._lookup_gen then jimiStop();jimiOpen();return end
  if not poster then return end
  elapsed=(elapsed+math.max(0,tonumber(dt) or 0))%12
  if not ready and not failed and elapsed>=2.8 and elapsed<7 then
    local ok,err=pcall(build);if not ok then release();failed=true;if printerr then printerr(tostring(err)) end end
  end
  local f=math.floor((elapsed-4)*30+1e-7)
  if ready and f~=last then gesture(f);last=f end
  local clock=math.floor(elapsed*12);local phase=clock%72-23
  if phase<1 or phase>=12 or mode~=0 then phase=0 end
  if phase~=flap then fold:SetLocalScale(1+.11*(1-math.cos(phase*math.pi/6)),1,1);flap=phase end
  local step=clock%36;if step~=breath then local b=(1-math.cos(step*math.pi/18))*.5;poster:SetLocalScale(1-.004*b,1+.012*b,1);breath=step end
end
jimiStop=function()
  jimiTick=nil
  if gen==adapter._lookup_gen then
    show(stage,false);release();show(front,false);show(back,false);show(fold,true)
    if fold then fold:SetLocalScale(1,1,1) end;if poster then poster:SetLocalScale(1,1,1) end
  else groups=nil end
  stage,poster,fold,back,front,gen=nil,nil,nil,nil,nil,nil
end
jimiOpen=function()
  gen=adapter._lookup_gen;stage=adapter:find('econ.shop736.jimi.stage');poster=stage and stage:GetChild('econ.shop736.jimi.pose01')
  fold=poster and poster:GetChild('jimi759.leftFeathers');front=poster and poster:GetChild('jimi759.faceWing');back=poster and poster:GetChild('jimi759.backWing')
  elapsed,cursor,offset,ready,failed,last,mode,flap,breath=0,1,1,false,false,nil,0,0,0
  if fold and back and front then show(fold,true);fold:SetLocalScale(1,1,1);show(back,true);show(front,true);show(poster,true);poster:SetLocalScale(1,1,1);show(stage,true) else poster=nil end
  jimiTick=tick
end
end
-- JIMI759 END`;
const leaf=findScriptLeaf(g),lua=leaf.buf.toString();assert(lua.includes("if page=='shop' and ctrl.econ_pick=='jimi' and not ctrl.shop_confirm then"));leaf.field.payload=Buffer.from(lua.replace(/-- JIMI759 BEGIN[\s\S]*?-- JIMI759 END/,()=>player).replaceAll('v759_v7 /','v759_v8 /'));
writeGil(g,out,{label:'759_v8',expectMarker:'v759',expectRecs:g.recs.length-old.length+1,assert(disk){const b=disk.byName.get('jimi759.backWing'),p=disk.byName.get(poster.name);assert.equal(ids(p)[0],b.id);assert.equal(ids(p).at(-1),face.id);for(const s of states(b))assert.deepEqual(xy(s,504),[Math.fround(X),Math.fround(Y)]);assert(findScriptLeaf(disk).buf.equals(leaf.field.payload));if(process.argv[2])fs.writeFileSync(process.argv[2],findScriptLeaf(disk).buf.toString().match(/-- JIMI759 BEGIN[\s\S]*?-- JIMI759 END/)[0]);}});
console.log('翼组与肩片',sets.map(x=>x.length),'存档字节',fs.statSync(input).size,fs.statSync(out).size);
