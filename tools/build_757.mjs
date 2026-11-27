import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadTree, findScriptLeaf, writeGil} from './gil/gilwrite.mjs';
import {pairOf,pairValue,setPair,stateBlocks,cloneField,asIdList,setChildList,textsOf} from './gil/gilread.mjs';

const repo=fileURLToPath(new URL('../',import.meta.url));
const base='756_清理失效教程控件', release='757_教程图文间距与提示图标';
const dir=process.argv[2] || path.join(repo,release);
const out=path.join(dir,release+'.gil');
assert(!fs.existsSync(out),'757 已存在');
const g=loadTree(path.join(repo,base,base+'.gil'));
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(sha(g.src),'03176a5aa9a52c115ae4a95f4f7e133a3dfcdb1d1498ed742a6d504a93a415d5');
function component(r,id){
  for(const f of r.field.sub.filter(f=>f.field===505)){
    const c=f.sub?.find(s=>s.field===503)?.sub?.find(s=>s.field===id);
    if(c) return c;
  }
  throw Error('缺少组件 '+r.name+' '+id);
}
function get(n){const r=g.byName.get(n); assert(r,n);return r;}
function rect(r,b=r.states[0]){return [504,505].flatMap(k=>[0,1].map(i=>pairValue(pairOf(b,k),i)));}
const expected=new Map();
function place(r,x,y,w,h){
  for(const b of r.states){setPair(pairOf(b,504),x,y);setPair(pairOf(b,505),w,h);}
  expected.set(r.name,[x,y,w,h]);
}
function value(c,id,num){let f=c.sub.find(f=>f.field===id&&f.wt===0);if(!f)c.sub.push(f={field:id,wt:0});f.num=BigInt(num);}

// 克隆装饰性圆底，和放大镜位于同一页，父列表决定绘制顺序。
const hint=get('td.l2.page.3.ico.hint631'),parent=get('td.l2.page.3');
const donor=get('td.l1.page.8.ico.hint.bg'), field=cloneField(donor.field);
const id=Math.max(...g.recs.map(r=>r.id))+1, name=hint.name+'.bg';
function rebind(fields){for(const f of fields){if(f.wt===0&&f.num===BigInt(donor.id))f.num=BigInt(id);if(f.sub)rebind(f.sub);}}
rebind(field.sub);
field.sub.find(f=>f.field===504&&f.wt===0).num=BigInt(parent.id);
const nf=textsOf(field.sub,[]).find(f=>f.payload.toString()===donor.name);
nf.payload=Buffer.from(name);nf.len=nf.payload.length;
const back={name,field,id,states:stateBlocks(field.sub,[])};
g.byName.set(name,back);
hint.holder.push(field);
const children=asIdList(parent.childList.payload,true);assert(children.includes(hint.id));
children.splice(children.indexOf(hint.id),0,id);setChildList(parent.childList,children);
value(component(hint,84),502,0xfffff5d6);

// 以图标外缘为锚点。前缀靠右、后缀靠左，让字形宽度差不会累积到图标旁。
// 24 单位外圆 / 18 单位图案沿用提交、撤销和重做。问号自带底形，保留原贴图。
const rows=[
 ['td.home.page.1','rule.1.body.1.0','help619.icon','rule.1.body.3.0'],
 ['td.home.page.1','rule.1.body.2.0','ico.submit','ico.submit.t'],
 ['td.home.page.1','rule.5.body.2.0','ico.undo','ico.undo.t','ico.redo','ico.redo.t'],
 ['td.l1.page.1','notet','help619.icon'],
 ['td.l1.page.3','notet','ico.undo','ico.undo.t','ico.redo','ico.redo.t'],
 ['td.l1.page.8','body.0.0','ico.submit','ico.submit.t'],
 ['td.l1.page.8','notet','ico.hint','ico.hint.t'],
 ['td.l2.page.3','notet','ico.hint631','note631.tail'],
 ['td.l2.page.4','rewrite617.0','ico.submit'],
];
const gap=5; // 框边留白，字形自身还带侧边距
const edges=[];
for(const [page,prefix,icon,label,second,tail] of rows){
  const item=s=>get(page+'.'+s), first=item(prefix),glyph=item(icon);
  const bg=g.byName.get(glyph.name+'.bg');
  const [ox,y]=rect(glyph), size=bg?24:22;
  const [fx,,fw,fh]=rect(first);
  const text=component(first,75), str=text.sub.find(f=>f.field===510).sub.find(f=>f.field===501).payload.toString();
  const em=Number(text.sub.find(f=>f.field===512).num);
  // 全角字进位一个 em，西文采用半角估计；只决定整组起点，不决定字与图标的距离。
  const advance=[...str].reduce((n,c)=>n+em*(c===' '?0.3:c==='•'?0.5:c.charCodeAt(0)<128?0.54:1),0);
  const cx=Math.round(fx-fw/2+advance+size/2+gap+3);
  place(first,cx-size/2-gap-fw/2,y,fw,fh);value(text,508,2);
  function iconAt(ic,plate,x){const w=plate?18:22;if(plate)place(plate,x,y,24,24);place(ic,x,y,w,w);}
  function labelAt(s,left){const r=item(s),[,,,h]=rect(r),w=Math.min(rect(r)[2],14-left);assert(w>0);place(r,left+w/2,y,w,h);}
  iconAt(glyph,bg,cx);
  edges.push([first.name,(bg||glyph).name,gap]);
  const labelLeft=cx+size/2+gap;
  if(label){labelAt(label,labelLeft);edges.push([(bg||glyph).name,item(label).name,gap]);}
  if(second){const bx=labelLeft+2*em+10+12;iconAt(item(second),item(second+'.bg'),bx);labelAt(tail,bx+12+gap);}
  // 提交的后半句随标签走，保留语义组间距。
  if(page==='td.l1.page.8'&&icon==='ico.submit')labelAt('body.1.0',labelLeft+2*em+8);
}
const leaf=findScriptLeaf(g), old='v756 / 清理失效教程控件';
const src=leaf.buf.toString();assert.equal(src.split(old).length,3);
leaf.field.payload=Buffer.from(src.replaceAll(old,'v757 / 教程图文间距与提示图标'));
const report=writeGil(g,out,{label:'757 教程图文间距与提示图标',expectMarker:'v757',expectRecs:7860,assert(disk){
  for(const [n,want] of expected){const r=disk.byName.get(n);for(const b of r.states)assert.deepEqual(rect(r,b),want,n);}
  for(const [a,b,d] of edges){const [x,,w]=rect(disk.byName.get(a)),[u,,v]=rect(disk.byName.get(b));assert.equal(u-v/2-(x+w/2),d,a);}
  const ids=asIdList(disk.byName.get(parent.name).childList.payload,true);
  assert.equal(ids[ids.indexOf(hint.id)-1],id);assert.equal(disk.byName.get(name).parentId,parent.id);
  for(const [target,source] of [[hint.name,'td.l1.page.8.ico.hint'],[name,donor.name]]){
    for(const k of [502,503])assert.equal(component(disk.byName.get(target),84).sub.find(f=>f.field===k).num,component(disk.byName.get(source),84).sub.find(f=>f.field===k).num);
  }
  assert(findScriptLeaf(disk).buf.equals(leaf.field.payload));
}});
fs.writeFileSync(path.join(dir,'757_内嵌脚本.lua'),findScriptLeaf(report.g2).buf);
fs.writeFileSync(path.join(dir,'757_结构报告.json'),JSON.stringify({baseCommit:'6bbcb8a6a9d9',baseSha256:sha(g.src),sha256:sha(report.g2.src),controls:report.recs,rows:rows.length,gapsVerified:edges.length,frameGap:gap,newControl:name},null,2)+'\n');
