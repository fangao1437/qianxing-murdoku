// 商城详情左侧羽缘：把原首帧在局部矩形内的部分编入一组，绕内侧边横向舒展。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadTree,writeGil,findScriptLeaf} from './gil/gilwrite.mjs';
import {cloneField,asIdList,pairOf,pairValue,setPair,setChildList,writeVarint} from './gil/gilread.mjs';
const title='759_星穹叽米动画优化';
const file=v=>fileURLToPath(new URL(`../${title}/${title}_v${v}.gil`,import.meta.url));
assert(!fs.existsSync(file(6)));
const g=loadTree(file(5)), by=new Map(g.recs.map(r=>[r.id,r]));
const F=(f,k)=>f?.sub?.find(v=>v.field===k);
const component=(r,k)=>r.field.sub.filter(f=>f.field===505).map(f=>F(F(f,503),k)).find(Boolean);
const states=r=>F(component(r,13),12).sub.filter(f=>f.field===501).map(f=>F(f,502));
const ids=r=>asIdList(r.childList.payload,true).map(Number);
const pair=(s,k)=>[0,1].map(i=>pairValue(pairOf(s,k),i));
const stage=g.byName.get('econ.shop736.jimi.stage'),poster=by.get(ids(stage)[0]);
const leaves=ids(poster).map(id=>by.get(id));assert.equal(leaves.length,1564);
const geometry=r=>[...pair(states(r)[0],504),...pair(states(r)[0],505)];
const rects=leaves.map(geometry),unit=Math.min(...rects.map(r=>r[2]));
const left=Math.min(...rects.map(([x,,w])=>x-w/2)),top=Math.max(...rects.map(([,y,,h])=>y+h/2));
const hinge=left+16*unit;
const used=new Set();function walk(f,cb){cb(f);f.sub?.forEach(c=>walk(c,cb));}g.tree.forEach(f=>walk(f,v=>{if(v.wt===0)used.add(Number(v.num));}));
let next=1073990000,added=0;
function copy(src,parent,name){while(used.has(next))next++;const id=next++,field=cloneField(src.field),old=writeVarint(src.id);let renamed=0;walk(field,v=>{if(v.wt===0&&Number(v.num)===src.id)v.num=BigInt(id);else if(!v.sub&&v.payload?.equals(old)){v.payload=writeVarint(id);v.len=v.payload.length;}else if(!v.sub&&v.payload?.equals(Buffer.from(src.name))){v.payload=Buffer.from(name);v.len=v.payload.length;renamed++;}});assert.equal(renamed,1);F(field,504).num=BigInt(parent.id);parent.holder.push(field);added++;return {id,field,name,holder:parent.holder,childList:F(field,503)};}
const wing=copy(poster,poster,'jimi759.leftFeathers');
for(const s of states(wing))setPair(pairOf(s,504),hinge,0);
const bodyIds=[],wingIds=[],reference=new Uint32Array(128*80);
function paint(pixels,x,y,w,h,c){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){const k=j*128+i;assert.equal(pixels[k],0);pixels[k]=c;}}
function grid([x,y,w,h]){return [Math.round((x-w/2-left)/unit),Math.round((top-y-h/2)/unit),Math.round(w/unit),Math.round(h/unit)];}
for(const [index,r] of leaves.entries()){
 const [x,y,w,h]=grid(rects[index]),endX=x+w,endY=y+h;
 paint(reference,x,y,w,h,Number(F(component(r,84),502).num));
 if(x>=16||y>=72||endY<=48){bodyIds.push(r.id);continue;}
 const xa=Math.min(endX,16),ya=Math.max(y,48),yb=Math.min(endY,72);
 const pieces=[[x,ya,xa,yb,true],[x,y,endX,ya,false],[x,yb,endX,endY,false],[xa,ya,endX,yb,false]].filter(([a,b,c,d])=>c>a&&d>b);
 for(const [i,[a,b,c,d,moves]] of pieces.entries()){
  const parent=moves?wing:poster,leaf=i?copy(r,parent,`jf6.${index}.${i}`):r;
  F(leaf.field,504).num=BigInt(parent.id);(moves?wingIds:bodyIds).push(leaf.id);
  for(const s of states(leaf)){setPair(pairOf(s,504),left+(a+c)*unit/2-(moves?hinge:0),top-(b+d)*unit/2);setPair(pairOf(s,505),(c-a)*unit,(d-b)*unit);}
 }
}
assert(wingIds.length>10);setChildList(wing.childList,wingIds);setChildList(poster.childList,[...bodyIds,wing.id]);
const script=findScriptLeaf(g);let lua=script.buf.toString();
function patch(before,after){assert.equal(lua.split(before).length,2,before);lua=lua.replace(before,()=>after);}
patch('local stage, poster, generation','local stage, poster, generation, wing\nlocal wingStep = 0');
patch('or 0)) % 3','or 0)) % 6');
patch('local step = math.floor(elapsed * 12)',`local clock = math.floor(elapsed * 12)
  local phase = clock - 23
  if phase < 1 or phase >= 12 then phase = 0 end
  if wing and phase ~= wingStep then
    wingStep = phase
    wing:SetLocalScale(1 + 0.11 * (1 - math.cos(phase * math.pi / 6)), 1, 1)
  end
  local step = clock % 36`);
patch('    if poster and previousStep', '    if wing and wingStep ~= 0 then wing:SetLocalScale(1, 1, 1) end\n    if poster and previousStep');
patch('stage, poster, generation = nil, nil, nil','stage, poster, generation, wing = nil, nil, nil, nil');
patch('  if poster then\n    poster:SetLocalScale',`  wing = poster and poster:GetChild('${wing.name}')
  wingStep = 0
  if wing then wing:SetLocalScale(1, 1, 1); wing:SetActive(true); wing:SetVisible(true) end
  if poster then
    poster:SetLocalScale`);
lua=lua.replaceAll('v759_v5 /','v759_v6 /');script.field.payload=Buffer.from(lua);
writeGil(g,file(6),{label:'759_v6',expectRecs:g.recs.length+added,expectMarker:'v759',assert(disk){
 const records=new Map(disk.recs.map(r=>[r.id,r])),p=records.get(poster.id),group=records.get(wing.id);
 assert.equal(group.parentId,p.id);assert.deepEqual(ids(group),wingIds);
 for(let slot=0;slot<4;slot++){
  const pixels=new Uint32Array(reference.length),[dx,dy]=pair(states(group)[slot],504);
  for(const parent of [p,group])for(const id of ids(parent)){
   if(id===group.id)continue;const r=records.get(id),s=states(r)[slot];assert.equal(r.parentId,parent.id);
   let [x,y]=pair(s,504);if(parent===group){x+=dx;y+=dy;}
   paint(pixels,...grid([x,y,...pair(s,505)]),Number(F(component(r,84),502).num));
  }assert.deepEqual(pixels,reference);
 }
 const reread=findScriptLeaf(disk).buf;assert(reread.equals(script.field.payload));if(process.argv[2])fs.writeFileSync(process.argv[2],reread);
}});
console.log('四布局首帧网格一致，翼组图元',wingIds.length,'新增记录',added);
