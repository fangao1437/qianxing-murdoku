// 从 v2 原生矩形读取四套布局并打包，商城里只常驻缩略图。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {loadTree,writeGil,findScriptLeaf} from './gil/gilwrite.mjs';
import {asIdList,pairOf,pairValue,setPair,setChildList} from './gil/gilread.mjs';
const title='759_星穹叽米动画优化',dir=fileURLToPath(new URL('../'+title+'/',import.meta.url));
const out=path.join(dir,title+'_v3.gil');assert(!fs.existsSync(out));
const g=loadTree(path.join(dir,title+'_v2.gil')),by=new Map(g.recs.map(r=>[r.id,r]));
const F=(f,k)=>f?.sub?.find(v=>v.field===k);
const comp=(r,k)=>r.field.sub.filter(f=>f.field===505).map(f=>F(F(f,503),k)).find(Boolean);
const states=r=>F(comp(r,13),12).sub.filter(f=>f.field===501).map(f=>F(f,502));
const kids=r=>(r.childList?.payload?asIdList(r.childList.payload,true):[]).map(id=>by.get(Number(id)));
const xy=(s,k)=>[0,1].map(i=>pairValue(pairOf(s,k),i));
const stage=g.byName.get('econ.shop736.jimi.stage'),motion=g.byName.get('econ.shop736.jimi.motion759');
const groups=kids(motion),rows=groups.map(group=>kids(group).map(r=>{const slots=states(r).map(s=>[...xy(s,504),...xy(s,505)]);assert.equal(slots.length,4);slots.forEach(s=>assert.deepEqual(s,slots[0]));assert.equal(Number(F(comp(r,84),503).num),100001);return [...slots[0],Number(F(comp(r,84),502).num)];}));
const unit=Math.min(...rows.flat().map(r=>r[2])),colors=[...new Set(rows.flat().map(r=>r[4]))];
function byte(v){const n=Math.round(v);assert(n>=0&&n<256&&Math.abs(n-v)<0.0002);return n.toString(16).padStart(2,'0');}
const specs=rows.map(rs=>{const origin=Math.min(...rs.map(([x,y,w])=>x-w/2));const data=rs.map(([x,y,w,h,c])=>[(x-w/2-origin)/unit,(y-h/2)/unit,w/unit,h/unit,colors.indexOf(c)].map(byte).join('')).join('');return `{${origin},'${data}'}`;});
// 58 个带层序的千星原生形状。用翼尖分叉、弯月眼和蓝黑礼帽表现 04 姿态。
const icon=[];const E=(...v)=>icon.push([100002,...v]),R=(...v)=>icon.push([100001,...v]),T=(...v)=>icon.push([100003,...v]);
const ink='554F58',shade='D1CDD1',white='FBFBFA',navy='343544',gold='CCA368',blue='55718F';
E(0,61,83,9,0,'B79D7D');for(const sign of [-1,1]){E(sign*14,55,17,8,sign*9,'775A45');E(sign*14,54,13,5,sign*9,'B0875B');}
for(const sign of [-1,1]){E(sign*53,5,76,24,sign*-24,ink);E(sign*53,4,73,21,sign*-24,shade);for(const [x,y,w,h,a] of [[72,1,48,15,22],[65,9,43,13,30],[58,16,35,12,36]]){E(sign*x,y,w,h,sign*-a,ink);E(sign*x,y-1,w-2,h-2,sign*-a,white);}E(sign*48,4,48,22,sign*-18,white);}
E(0,23,85,67,0,ink);E(0,22,82,65,0,shade);E(-2,20,77,63,0,white);
E(-2,-11,78,60,0,ink);E(-2,-12,75,57,0,white);
for(const sign of [-1,1]){T(sign*29,14,22,26,sign*34,navy);R(sign*22,15,24,3,sign*22,gold);}
T(-1,28,13,23,180,shade);T(-2,26,10,18,180,white);E(-3,16,13,13,0,ink);E(-3,16,10,10,0,gold);R(-3,16,6,2,45,'F1CE93');
for(const [x,w] of [[-22,15],[8,20]]){E(x,-10,w,12,0,ink);E(x,-7,w+2,11,0,white);}
T(-8,-4,8,7,180,'48444C');E(-8,-6,8,3,0,'68616A');
R(4,-48,34,31,-9,ink);R(4,-49,31,27,-9,navy);R(-5,-49,4,23,-9,'565662');R(3,-38,34,7,-9,blue);E(3,-33,55,9,-9,ink);E(3,-34,51,6,-9,navy);
E(-20,-43,28,10,-23,ink);E(-20,-44,26,8,-23,white);E(-28,-42,14,5,-12,shade);E(-9,-39,11,11,0,gold);R(-9,-39,7,2,45,'F9D9A4');R(-9,-39,7,2,-45,'F9D9A4');
while(icon.length<58){const k=58-icon.length;E(13+k*2,32+k%2,4,1.6,-16,shade);}assert.equal(icon.length,58);
function shape(r,x,y,w,h,ang,mat,color){for(const s of states(r)){setPair(pairOf(s,504),x,y);setPair(pairOf(s,505),w,h);const rot=F(s,508);if(rot){rot.sub=ang?[{field:3,wt:5,f:ang}]:[];rot.payload=null;rot.len=ang?5:0;}}for(const [k,v] of [[502,parseInt('FF'+color,16)],[503,mat]])F(comp(r,84),k).num=BigInt(v);}
const script=findScriptLeaf(g);let lua=script.buf.toString();function patch(a,b){assert.equal(lua.split(a).length,2,a.slice(0,100));lua=lua.replace(a,()=>b);}
const sub=[];function collect(r){sub.push(r);kids(r).forEach(collect);}kids(stage).forEach(collect);
// 静态候场组，复用原有 58 个矩形 ID 和一个组，剩余舞台记录从布局树移除。
const poster=groups[0],posterLeaves=kids(poster).slice(0,58);assert.equal(posterLeaves.length,58);
const keep=new Set([poster,...posterLeaves]),remove=new Set(sub.filter(r=>!keep.has(r)).map(r=>r.field));
setChildList(stage.childList,[poster.id]);F(poster.field,504).num=BigInt(stage.id);setChildList(poster.childList,posterLeaves.map(r=>r.id));
for(const s of states(poster))setPair(pairOf(s,504),0,0);
for(const [i,[mat,x,y,w,h,rot,col]] of icon.entries()){
 const name='econ.shop736.jimi.shelf.'+(i+1),s=g.byName.get(name),cx=957+x*1.12,cy=322+y*1.12,W=w*1.12,H=h*1.12;
 shape(s,(cx-960)*5/6,(540-cy)*5/6,W*5/6,H*5/6,rot,mat,col);
 const line=lua.split('\n').find(v=>v.includes("push({id='"+name+"'"));assert(line);patch(line,line.replace(/rect=\{[^}]+\}/,`rect={x=${cx-W/2},y=${cy-H/2},w=${W},h=${H}}`));shape(posterLeaves[i],x*.79,-y*.79,w*.79,h*.79,rot,mat,col);
}
for(let i=stage.holder.length-1;i>=0;i--)if(remove.has(stage.holder[i]))stage.holder.splice(i,1);
lua=lua.replace(/^  add\("root\/econ\.ui742\/econ\.shop736\.anim\.sheet\/econ\.shop736\.anim\.top\/econ\.shop736\.jimi\.stage[^"\n]*", \[=\[[\s\S]*?\]=\]\)\r?\n/gm,'');
const old=lua.match(/-- JIMI759 BEGIN[\s\S]*?-- JIMI759 END/)[0],clock=old.slice(old.indexOf('  local t=a.t'),old.lastIndexOf('\nend'));
patch('local function sync_econ_paper_anim749(dt)','local jimiTick,jimiStop,jimiOpen\nlocal function sync_econ_paper_anim749(dt)');
patch('  if page ~= "shop" and page ~= "bag" then\n    if econ749_st.activePage',`  if page=='shop' and ctrl.econ_pick=='jimi' and not ctrl.shop_confirm then
    if not jimiTick then jimiOpen() end
    if jimiTick then jimiTick(dt) end
  elseif jimiTick then jimiStop() end
  if page ~= "shop" and page ~= "bag" then
    if econ749_st.activePage`);
patch('  sync_jimi_anim758(dt)\n','');patch('function OnDisable() end','function OnDisable() if jimiTick then jimiStop() end end');patch('function OnDestroy()\n','function OnDestroy()\n  if jimiTick then jimiStop() end\n');
patch(old,`-- JIMI759 BEGIN
do
${old.slice(old.indexOf('local sharedSpec'),old.indexOf('local a={}') )}
local unit=${unit}
local function resources() return {${specs.join(',\n')}}, {${colors.join(',')}} end
local a
local function release()
  if a and a.motion then game.DestroyClientUIControl(a.motion); a.motion=nil end
end
jimiStop=function()
  jimiTick=nil
  if a and a.stage then a.stage:SetVisible(false); a.stage:SetActive(false) end
  release(); a=nil
end
local function instance(id,parent)
  local c=assert(game.InstantiateClientUIControl(id,parent),'叽米模板不可用')
  return c
end
local function center(c)
  c:SetAnchorMin(.5,.5); c:SetAnchorMax(.5,.5); c:SetPivot(.5,.5)
end
local function start()
  local stage=assert(adapter:find('econ.shop736.jimi.stage')); a.stage=stage
  a.poster=assert(stage:GetChild('${poster.name}')); a.poster:SetActive(true); a.poster:SetVisible(true)
  stage:SetActive(true); stage:SetVisible(true)
  a.motion=instance(1073742330,stage); a.motion:SetVisible(false); center(a.motion); a.motion:SetActive(true)
  a.data,a.colors=resources(); a.parents={}; a.parts={}; a.layers={}; a.modes={}
  for i=1,#a.data do
    local group=instance(1073742330,a.motion); center(group); group:SetAnchoredPosition(0,0); group:SetActive(true); group:SetVisible(false)
    a.parents[i]=group
    if i<=5 then a.parts[i]=group else a.layers[i-5]=group end
  end
  a.group=1; a.offset=1
end
local function chunk()
  for n=1,96 do
    local data=a.data[a.group]; if not data then return true end
    local str,o=data[2],a.offset
    local x=tonumber(str:sub(o,o+1),16); local y=tonumber(str:sub(o+2,o+3),16)
    local w=tonumber(str:sub(o+4,o+5),16); local h=tonumber(str:sub(o+6,o+7),16)
    local c=instance(1073742357,a.parents[a.group]); center(c); c:SetImage(Enum.ImageSource.StaticReference,100001)
    c.imageType=Enum.ImageType.Stretch; c.imageColor=a.colors[1+tonumber(str:sub(o+8,o+9),16)]
    c:SetSizeDelta(w*unit,h*unit); c:SetAnchoredPosition(data[1]+(x+w/2)*unit,(y+h/2)*unit); c:SetVisible(true); c:SetActive(true)
    a.offset=o+10; if a.offset>#str then a.group=a.group+1; a.offset=1 end
  end
end
local function play(dt)
  a.t=(a.t+math.max(0,tonumber(dt) or 0))%10
${clock}
end
local function tick(dt)
  if a.gen~=adapter._lookup_gen then jimiStop(); jimiOpen(); return end
  if a.failed then return end
  if a.ready then play(dt); return end
  local ok,ready=pcall(function() if not a.stage then start() end; return chunk() end)
  if not ok then release(); a.failed=true; if printerr then printerr('[叽米预览] '..tostring(ready)) end; return end
  if ready then a.data=nil; a.colors=nil; a.ready=true; play(0); a.motion:SetVisible(true); a.poster:SetVisible(false) end
end
jimiOpen=function() a={gen=adapter._lookup_gen,t=0}; jimiTick=tick end
end
-- JIMI759 END`);
lua=lua.replaceAll('v759_v2 /','v759_v3 /');script.field.payload=Buffer.from(lua);
writeGil(g,out,{label:'759_v3',expectMarker:'v759',expectRecs:g.recs.length-remove.size,assert(disk){assert(findScriptLeaf(disk).buf.equals(script.field.payload));assert(!disk.byName.has(motion.name));assert.equal(asIdList(disk.byName.get(stage.name).childList.payload,true).length,1);assert(disk.src.length<g.src.length);if(process.argv[2])fs.writeFileSync(path.join(process.argv[2],'player.lua'),findScriptLeaf(disk).buf);}});
console.log('按需矩形',rows.flat().length,'移除常驻记录',remove.size,'商品图',icon.length,'字节',fs.statSync(out).size);
