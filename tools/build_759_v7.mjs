// 从官方 idx55 对应的六羽矢量重建前景翼。运行时只变换它的父控件。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadTree, writeGil, findScriptLeaf} from './gil/gilwrite.mjs';
import {asIdList,cloneField,writeVarint,setChildList,pairOf,pairValue,setPair} from './gil/gilread.mjs';
const title='759_星穹叽米动画优化';
const file=v=>fileURLToPath(new URL(`../${title}/${title}_v${v}.gil`,import.meta.url));
assert(!fs.existsSync(file(7)));
const source=new URL('../758_星穹叽米动画上架商城/758_下一轮官方拟合提交/五姿态最新版_05左翼六羽校形_v41/05_v41_左翼构造.json',import.meta.url);
const asset=JSON.parse(fs.readFileSync(source));
assert(asset.reference.includes('idx55'));
const field=(f,k)=>f?.sub?.find(v=>v.field===k);
const comp=(r,k)=>r.field.sub.filter(v=>v.field===505).map(v=>field(field(v,503),k)).find(Boolean);
const states=r=>field(comp(r,13),12).sub.filter(v=>v.field===501).map(v=>field(v,502));
const ids=r=>asIdList(r.childList.payload,true).map(Number);
const pair=(s,k)=>[0,1].map(i=>pairValue(pairOf(s,k),i));
const tree=loadTree(file(6)), records=new Map(tree.recs.map(r=>[r.id,r]));
const folded=tree.byName.get('jimi759.leftFeathers'),poster=records.get(folded.parentId),pixel=records.get(ids(folded)[0]);
const body=ids(poster).filter(id=>id!==folded.id).map(id=>states(records.get(id))[0]);
const unit=Math.min(...body.map(s=>pair(s,505)[0]));
const left=pair(states(folded)[0],504)[0]-16*unit;
const top=Math.max(...body.map(s=>pair(s,504)[1]+pair(s,505)[1]/2));
const angle=41*Math.PI/180;
// 预采样折向镜头的羽面，四次子像素采样保留浅色羽缘和轮廓透明度。
const polys=asset.action.shapes.map(shape=>{
 assert(!/[^MLZ\s\d.,+-]/i.test(shape.d));
 const values=shape.d.match(/-?\d+(?:\.\d+)?/g).map(Number), points=[];
 for(let i=0;i<values.length;i+=2)points.push([(236-values[i])*0.16,(154-values[i+1])*0.088]);
 return {points,rgb:parseInt(shape.color.slice(1),16)};
});
function inside(poly,x,y){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const [a,b]=poly[i],[c,d]=poly[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;
}return yes;}
const rects=[]; let previous=new Map();
for(let y=-5;y<6;y++){
 const row=[];for(let x=0;x<22;x++){
  let n=0,r=0,g=0,b=0;for(const u of [.25,.75])for(const v of [.25,.75]){
   const p=polys.findLast(s=>inside(s.points,x+u,y+v));if(!p)continue;
   n++;r+=p.rgb>>16;g+=(p.rgb>>8)&255;b+=p.rgb&255;
  }row.push(n?Math.round(255*n/4)*2**24+Math.round(r/n)*65536+Math.round(g/n)*256+Math.round(b/n):0);
 }
 const curr=new Map();for(let x=0;x<row.length;){let end=x+1;while(end<row.length&&row[end]===row[x])end++;
  if(row[x]){const key=[x,end,row[x]].join(),rect=previous.get(key)||{x,y,w:end-x,h:0,color:row[x]};if(!rect.h)rects.push(rect);rect.h++;curr.set(key,rect);}x=end;
 }previous=curr;
}
// 用实际采样后的主羽尖对准小喙，避免喙中心落进羽片之间的透明缝。
const solid=rects.filter(r=>Math.floor(r.color/2**24)===255);
const cells=solid.flatMap(r=>Array.from({length:r.w*r.h},(_,i)=>[r.x+i%r.w+.5,r.y+Math.floor(i/r.w)+.5]));
const [tipX,tipY]=cells.sort((a,b)=>Math.hypot(a[0]-19,a[1]-1)-Math.hypot(b[0]-19,b[1]-1))[0];
const shoulder=[left+(27.6-tipX*Math.cos(angle)+tipY*Math.sin(angle))*unit,top-(39.2+tipX*Math.sin(angle)+tipY*Math.cos(angle))*unit];
function walk(f,fn){fn(f);f.sub?.forEach(c=>walk(c,fn));}
const used=new Set();tree.tree.forEach(f=>walk(f,v=>{if(v.wt===0)used.add(Number(v.num));}));let next=1074000000;
function clone(src,parent,name){while(used.has(next))next++;const id=next++,f=cloneField(src.field),old=writeVarint(src.id);let names=0;
 walk(f,v=>{if(v.wt===0&&Number(v.num)===src.id)v.num=BigInt(id);else if(!v.sub&&v.payload?.equals(old)){v.payload=writeVarint(id);v.len=v.payload.length;}else if(!v.sub&&v.payload?.equals(Buffer.from(src.name))){v.payload=Buffer.from(name);v.len=v.payload.length;names++;}});assert.equal(names,1);
 field(f,504).num=BigInt(parent.id);parent.holder.push(f);return {field:f,id,name,holder:parent.holder,childList:field(f,503)};
}
const face=clone(poster,poster,'jimi759.faceWing');
for(const s of states(face))setPair(pairOf(s,504),...shoulder);
const flags=comp(face,14),hidden=field(flags,17)||{field:17,wt:2};if(!field(flags,17))flags.sub.push(hidden);
Object.assign(hidden,{sub:[{field:503,wt:0,num:1n}],payload:null,len:0});
const feathers=rects.map(({x,y,w,h,color},i)=>{const p=clone(pixel,face,`jf7.${i}`);for(const s of states(p)){
 setPair(pairOf(s,504),(x+w/2)*unit,(y+h/2)*unit);setPair(pairOf(s,505),w*unit,h*unit);
 }field(comp(p,84),502).num=BigInt(color);return p.id;});
setChildList(face.childList,feathers);setChildList(poster.childList,[...ids(poster),face.id]);
const leaf=findScriptLeaf(tree);let lua=leaf.buf.toString();
function patch(from,to){assert.equal(lua.split(from).length,2,from);lua=lua.replace(from,()=>to);}
patch('local wingStep = 0',`local wingStep = 0
local faceWing, faceStep
local function setFace(step)
  if not faceWing or step == faceStep then return end
  local was = faceStep
  faceStep = step
  if step == 0 then
    faceWing:SetVisible(false); faceWing:SetActive(false)
    return
  end
  local t = step / 18
  local smooth = t * t * (3 - 2 * t)
  faceWing:SetLocalScale(0.08 + 0.92*smooth, 0.22 + 0.78*smooth, 1)
  faceWing:SetLocalRotation(0, 0, -85 + 126*smooth)
  if not was or was == 0 then faceWing:SetActive(true); faceWing:SetVisible(true) end
end`);
patch('or 0)) % 6','or 0)) % 12');
patch('local phase = clock - 23',`local frame = math.floor(elapsed * 30) - 120
  local lift = 0
  if frame > 0 and frame < 18 then lift = frame
  elseif frame >= 18 and frame < 38 then lift = 18
  elseif frame >= 38 and frame < 62 then lift = (62 - frame) * 0.75 end
  setFace(lift)
  local phase = (clock % 72) - 23`);
patch('    if wing and wingStep ~= 0','    setFace(0)\n    if wing and wingStep ~= 0');
patch('stage, poster, generation, wing = nil, nil, nil, nil','stage, poster, generation, wing, faceWing, faceStep = nil, nil, nil, nil, nil, nil');
patch('  wingStep = 0\n  if wing then',`  faceWing = poster and poster:GetChild('${face.name}')
  faceStep = nil
  setFace(0)
  wingStep = 0
  if wing then`);
lua=lua.replaceAll('v759_v6 /','v759_v7 /');leaf.field.payload=Buffer.from(lua);
writeGil(tree,file(7),{label:'759_v7',expectMarker:'v759',expectRecs:tree.recs.length+1+feathers.length,assert(disk){
 const byId=new Map(disk.recs.map(r=>[r.id,r])),fg=byId.get(face.id);
 assert.equal(ids(byId.get(poster.id)).at(-1),face.id);assert.deepEqual(ids(fg),feathers);
 assert.equal(field(field(comp(fg,14),17),503).num,1n);
 // 在四套布局的喙中心和双眼区域取样；从落盘 UI 几何逆变换到满抬姿态。
 const angle=41*Math.PI/180;
 for(let slot=0;slot<4;slot++){
  const [ox,oy]=pair(states(fg)[slot],504);const contains=(x,y)=>{
   const dx=left+x*unit-ox,dy=top-y*unit-oy,px=dx*Math.cos(angle)+dy*Math.sin(angle),py=-dx*Math.sin(angle)+dy*Math.cos(angle);
   return feathers.some(id=>{const p=byId.get(id),s=states(p)[slot],[cx,cy]=pair(s,504),[w,h]=pair(s,505);return Math.abs(px-cx)<w/2&&Math.abs(py-cy)<h/2&&Number(field(comp(p,84),502).num)/2**24>=.5*255;});
  };assert(contains(27.6,39.2),'喙前接触');for(const x of [22,36])for(const y of [33,34,35])assert(!contains(x,y),'保留眼部');
 }
 assert(findScriptLeaf(disk).buf.equals(leaf.field.payload));
 if(process.argv[2])fs.writeFileSync(process.argv[2],lua.match(/-- JIMI759 BEGIN[\s\S]*?-- JIMI759 END/)[0]);
}});console.log('羽面矩形',feathers.length,'存档增加字节',fs.statSync(file(7)).size-fs.statSync(file(6)).size);
