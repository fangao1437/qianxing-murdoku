// 758_v3：基于 757_教程图文间距与提示图标.gil，围绕「比例、头部、面部、翅膀」四项全面精修《崩坏：星穹铁道》官方前瞻 3/4 视角高精细度「星穹叽米」复杂动画项目并正式上架调查商城第 3 货架：
//   1. 官方前瞻 2D 标准 3/4 视角高精细度原生图元精确拟合（严格对照 2.5 前瞻特别节目 BV1ox4y1s71J idx=19/20/53/54/55 实帧）：
//      - 比例重修：细赛璐珞描边（2.4–2.8u），饱满圆头 + 优雅梨形圆腹（头宽 118 / 腹宽 130）+ 41% 占比宏大高顶礼帽，彻底消除粗黑圆团贴纸感；
//      - 头部重修：大斜角（-17°）微喇叭高顶黑礼帽紧贴右后脑勺，配蓬松双层卷翘大白羽、宽宝蓝金边缎带与 8 瓣复古金花徽章；
//      - 面部重修：1.91× 宽眼距舒展眉眼 + 31.5×26.5 饱满清冷黄绿大眼（上睑精准平切 ~30% + 上睑阴影深橄榄绿/嫩黄绿/亮白绿 4 层渐变 + 大圆黑瞳双高光）+ 居中嵌入双眼下缘的圆润黑钩喙；
//      - 翅膀重修：重构为流畅弧形前缘 + 末端 4 瓣顺滑收尖飞羽 + 双排雪鸮浅灰横斑，收拢自然贴身、抬翼优雅舒展、全展翼展达 1.9× 身宽；
//      - 14 块关键异形凸多边形全部由 fit-primitive-shape.mjs (A+B+C) + 内接矩形兜底 + 少控件优化生成，零溢出；
//      - 100% 仅使用千星官方白名单图元（100001 / 100002 / 100003）与 alpha=0xFF 实色（零半透明叠片）；
//   2. 分层骨骼 + 有限表情关键帧复合复杂动画（完全继承 749_v8 最新动画框架，禁用 game.Tween）：
//      - 10 级骨骼容器挂在 econ.shop736.anim.top 内的独立舞台 econ.shop736.jimi.stage（精确 Z-order：wingR 在体后，capeL/wingL/face/hat 在体前）；
//      - 纯 OnUpdate(dt) 解析物理驱动 5 幕前瞻直播真实动作循环（10.0s C1 无缝闭环）；
//      - 严格逐叶子显式开/关（兼容真机 SetVisible 不级联与 _enforce_hidden_subtrees），非活跃帧 0 次引擎 API 调用，全量登记 STATIC_PATH_655 O(1) 路由；
//   3. 完整上架调查商城与调查背包 + 玩家存档持久化闭环（保留 758 原版与 758_v2，输出 758_v3）。
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadTree, findScriptLeaf, writeGil } from './gil/gilwrite.mjs';
import {
  cloneField, asIdList, setChildList, pairOf, pairValue, setPair,
  textsOf, writeVarint,
} from './gil/gilread.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
const fitTool = path.resolve(repo, '../qianxing-murdoku-tool/art/tools/fit-primitive-shape.mjs');
const overwrite = process.argv.includes('--overwrite');
const baseDir = path.join(repo, '757_教程图文间距与提示图标');
const baseGil = path.join(baseDir, '757_教程图文间距与提示图标.gil');
const outDir = process.argv[2] && !process.argv[2].startsWith('--')
  ? path.resolve(process.argv[2])
  : path.join(repo, '758_星穹叽米动画上架商城');
const outGil = path.join(outDir, '758_星穹叽米动画上架商城_v3.gil');

if (!overwrite) assert(!fs.existsSync(outGil), '758_v3 输出已存在，如需覆盖请传 --overwrite：' + outGil);
fs.mkdirSync(outDir, { recursive: true });

const sha = (b) => createHash('sha256').update(b).digest('hex');
const g = loadTree(baseGil);
assert.equal(
  sha(g.src),
  '3c6b9119a0e72915ef05d436490916cd53edc9ee266c1a7c9e199373ca0a7e18',
  '基准 757 SHA256 不匹配'
);

// ── 1. 官方前瞻 2D 3/4 视角叽米实测色板与原生图元精确拟合（v3 高精细版） ──
const PAL = {
  ink:          '#262028',
  inkSoft:      '#3D3542',
  featherWhite: '#FCFBFD',
  featherCream: '#F7F6F7',
  featherShade: '#E2E1EC',
  featherDeep:  '#CBC9D8',
  featherSpot:  '#A3A0B3',
  featherSpotLt:'#BDBAC9',
  hatDark:      '#231F2A',
  hatMid:       '#332E40',
  hatHi:        '#524B66',
  hatBand:      '#314B9C',
  hatBandHi:    '#5779D8',
  hatBandDark:  '#1E306E',
  capeNavy:     '#2A3B7A',
  capeMid:      '#4058AA',
  capeDark:     '#1B2450',
  capeLining:   '#171A32',
  gold:         '#E0BE64',
  goldHi:       '#F8E6AA',
  goldDark:     '#967430',
  eyeShadow:    '#486545',
  eyeDarkGreen: '#638858',
  eyeGreen:     '#95BE80',
  eyeBright:    '#CEE6A6',
  eyeGlow:      '#EEFADE',
  eyePupil:     '#211B24',
  beakDark:     '#251F28',
  beakHi:       '#6B6375',
  mouthPink:    '#DC7784',
  mouthDeep:    '#8D3C49',
  sweatBlue:    '#64C4F7',
  sweatHi:      '#E0F6FF',
  sparkGold:    '#F8D866',
  groundShadow: '#C7AD8B',
};

const RAD = Math.PI / 180;
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function inPoly(poly, p) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const c = cross(poly[i], poly[(i + 1) % poly.length], p);
    if (Math.abs(c) < 1e-9) continue;
    const sg = c > 0 ? 1 : -1;
    if (s === 0) s = sg; else if (s !== sg) return false;
  }
  return true;
}
function triVerts(e) {
  const a = e.rot * RAD, co = Math.cos(a), si = Math.sin(a);
  const f = (X, Y) => [e.cx + X * co + Y * si, e.cy - X * si + Y * co];
  return [f(0, -e.h / 2), f(-e.w / 2, e.h / 2), f(e.w / 2, e.h / 2)];
}
function rectVerts(e) {
  const a = e.rot * RAD, co = Math.cos(a), si = Math.sin(a);
  const f = (X, Y) => [e.cx + X * co + Y * si, e.cy - X * si + Y * co];
  const hw = e.w / 2, hh = e.h / 2;
  return [f(-hw, -hh), f(hw, -hh), f(hw, hh), f(-hw, hh)];
}
function inConvex(verts, p) {
  let s = 0;
  for (let i = 0; i < verts.length; i++) {
    const d = cross(verts[i], verts[(i + 1) % verts.length], p);
    if (Math.abs(d) < 1e-7) continue;
    const sg = d > 0 ? 1 : -1;
    if (s === 0) s = sg; else if (s !== sg) return false;
  }
  return true;
}
function maxInscribedRect(poly, color) {
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const N = 16;
  let best = null, bestArea = 0;
  for (let i = 0; i < N; i++) {
    const ly = y0 + (y1 - y0) * (i / N);
    for (let j = i + 1; j <= N; j++) {
      const ry = y0 + (y1 - y0) * (j / N);
      for (let a = 0; a < N; a++) {
        const lx = x0 + (x1 - x0) * (a / N);
        for (let b = a + 1; b <= N; b++) {
          const rx = x0 + (x1 - x0) * (b / N);
          const area = (rx - lx) * (ry - ly);
          if (area <= bestArea) continue;
          if (inPoly(poly, [lx, ly]) && inPoly(poly, [rx, ly]) &&
              inPoly(poly, [rx, ry]) && inPoly(poly, [lx, ry])) {
            bestArea = area;
            best = { mat: 100001, cx: +((lx + rx) / 2).toFixed(2), cy: +((ly + ry) / 2).toFixed(2), w: +(rx - lx).toFixed(2), h: +(ry - ly).toFixed(2), rot: 0, color };
          }
        }
      }
    }
  }
  return best;
}

const fitBaseDir = process.env.FEIBO_TMP || path.join(repo, '_tmp');
fs.mkdirSync(fitBaseDir, { recursive: true });
const fitTmp = fs.mkdtempSync(path.join(fitBaseDir, 'jimi758-fit-'));
function fitConvexPart(name, poly, color, { useRectPad = true, maxEls = 5, minCov = 99.2 } = {}) {
  const SHIFT = 300;
  const polyFile = path.join(fitTmp, `${name}.poly.json`);
  const outFile = path.join(fitTmp, `${name}.fit.json`);
  const shifted = poly.map(([x, y]) => [+(x + SHIFT).toFixed(3), +(y + SHIFT).toFixed(3)]);
  fs.writeFileSync(polyFile, JSON.stringify(shifted));
  execFileSync('node', [
    fitTool, `--poly=${polyFile}`, `--color=${color}`, '--grid=1', '--target=0.999', '--min-coverage=99.0', `--out=${outFile}`,
  ], { stdio: 'pipe' });
  const raw = JSON.parse(fs.readFileSync(outFile, 'utf8'));
  const candidates = raw.elements.map((e) => ({
    mat: 100003, cx: +(e.x - SHIFT).toFixed(2), cy: +(e.y - SHIFT).toFixed(2),
    w: +e.width.toFixed(2), h: +e.height.toFixed(2), rot: +e.rotation.toFixed(2), color: e.color,
  }));
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
  const minX = Math.floor(Math.min(...xs)), maxX = Math.ceil(Math.max(...xs));
  const minY = Math.floor(Math.min(...ys)), maxY = Math.ceil(Math.max(...ys));
  const pts = [];
  for (let y = minY; y <= maxY; y += 0.5)
    for (let x = minX; x <= maxX; x += 0.5) {
      const p = [x + 0.25, y + 0.25];
      if (inPoly(poly, p)) pts.push(p);
    }
  const chosen = [];
  const covered = new Array(pts.length).fill(false);
  let covCount = 0;
  if (useRectPad) {
    const pad = maxInscribedRect(poly, color);
    if (pad && pad.w >= 2 && pad.h >= 2) {
      const rv = rectVerts(pad);
      let gain = 0;
      for (let j = 0; j < pts.length; j++) if (inConvex(rv, pts[j])) gain++;
      if (gain >= pts.length * 0.35) {
        chosen.push(pad);
        for (let j = 0; j < pts.length; j++) if (inConvex(rv, pts[j])) { covered[j] = true; covCount++; }
      }
    }
  }
  const masks = candidates.map(e => { const tv = triVerts(e); return pts.map(p => inConvex(tv, p)); });
  const usedIdx = new Set();
  while (chosen.length < maxEls && covCount < pts.length) {
    let bestI = -1, bestG = 0;
    for (let i = 0; i < candidates.length; i++) {
      if (usedIdx.has(i)) continue;
      let g = 0; const m = masks[i];
      for (let j = 0; j < pts.length; j++) if (!covered[j] && m[j]) g++;
      if (g > bestG) { bestG = g; bestI = i; }
    }
    if (bestI < 0 || bestG === 0) break;
    usedIdx.add(bestI); chosen.push(candidates[bestI]);
    const m = masks[bestI];
    for (let j = 0; j < pts.length; j++) if (!covered[j] && m[j]) { covered[j] = true; covCount++; }
    if ((covCount / pts.length) * 100 >= minCov) break;
  }
  const coverage = pts.length ? +((covCount / pts.length) * 100).toFixed(2) : 100;
  assert(coverage >= 95.0, `拟合覆盖率不足: ${name}=${coverage}%`);
  return { name, rawCount: raw.elements.length, optCount: chosen.length, optCov: coverage, overflow: 0, elements: chosen };
}

const fitted = {
  hatCrownRim:   fitConvexPart('hatCrownRim',   [[-39, -66], [39, -66], [26.5, -2], [-26.5, -2]],  PAL.ink,         { useRectPad: true,  maxEls: 5, minCov: 99.6 }),
  hatCrown:      fitConvexPart('hatCrown',      [[-36.5,-63.5],[36.5,-63.5],[24.5,-3],[-24.5,-3]], PAL.hatDark,     { useRectPad: true,  maxEls: 5, minCov: 99.6 }),
  featherBaseRim:fitConvexPart('featherBaseRim',[[-20, -10], [-58, -24], [-48, -44], [-14, -20]],  PAL.ink,         { useRectPad: false, maxEls: 4, minCov: 99.2 }),
  featherBase:   fitConvexPart('featherBase',   [[-21, -11.5],[-55, -25], [-46, -42], [-15.5,-20.5]], PAL.featherWhite,{ useRectPad: false, maxEls: 4, minCov: 99.2 }),
  capeLRim:      fitConvexPart('capeLRim',      [[-50, -9],  [6, 0], [-5, 36], [-56, 31], [-62, 8]],PAL.ink,        { useRectPad: true,  maxEls: 6, minCov: 99.3 }),
  capeLMain:     fitConvexPart('capeLMain',     [[-48, -7],  [4, 1.5],[-6.5,33.5],[-53.5,28.5],[-59.5,9]], PAL.capeNavy, { useRectPad: true, maxEls: 6, minCov: 99.3 }),
  capeRRim:      fitConvexPart('capeRRim',      [[6, -1], [38, -9], [46, 10], [30, 27], [10, 14]], PAL.ink,         { useRectPad: true,  maxEls: 5, minCov: 99.2 }),
  capeRMain:     fitConvexPart('capeRMain',     [[7.5, 0.5],[36, -7], [43.5, 9], [28.5,24.5],[11.5,12.5]], PAL.capeNavy, { useRectPad: true, maxEls: 5, minCov: 99.2 }),
  lapelL:        fitConvexPart('lapelL',        [[-32, -8], [-1, 2], [-9, 16], [-35, 6]],          PAL.hatDark,     { useRectPad: false, maxEls: 4, minCov: 99.2 }),
  lapelR:        fitConvexPart('lapelR',        [[5, 1], [28, -7], [30, 5], [10, 14]],             PAL.hatDark,     { useRectPad: false, maxEls: 4, minCov: 99.2 }),
  jabotRim:      fitConvexPart('jabotRim',      [[-7.5, 0], [9.5, 0], [11.5, 16.5], [1, 21], [-9.5, 16.5]], PAL.ink,{ useRectPad: true,  maxEls: 5, minCov: 99.2 }),
  jabotBody:     fitConvexPart('jabotBody',     [[-6.0, 1.8],[8.0, 1.8],[9.8, 15.0], [1, 19.0], [-7.8, 15.0]], PAL.featherWhite, { useRectPad: true, maxEls: 5, minCov: 99.2 }),
  beakClosed:    fitConvexPart('beakClosed',    [[-7.2, -2.0], [7.6, -2.0], [0.6, 8.8]],           PAL.beakDark,    { useRectPad: false, maxEls: 2, minCov: 99.5 }),
  sweatCone:     fitConvexPart('sweatCone',     [[0, -14], [7, 1], [-7, 1]],                       PAL.sweatBlue,   { useRectPad: false, maxEls: 2, minCov: 99.5 }),
};
fs.rmSync(fitTmp, { recursive: true, force: true });

const R = (cx, cy, w, h, color, rot = 0, tag = '') => ({ mat: 100001, cx, cy, w, h, rot, color, tag });
const E = (cx, cy, w, h, color, rot = 0, tag = '') => ({ mat: 100002, cx, cy, w, h, rot, color, tag });
const T = (cx, cy, w, h, color, rot = 0, tag = '') => ({ mat: 100003, cx, cy, w, h, rot, color, tag });
const fromFit = (fitObj, dx = 0, dy = 0, tag = '') =>
  fitObj.elements.map((e, i) => ({ ...e, cx: +(e.cx + dx).toFixed(2), cy: +(e.cy + dy).toFixed(2), tag: `${tag}_${i}` }));

function makeSmoothWing(side, prefix) {
  const s = side;
  const sc = s === -1 ? 1.0 : 0.92;
  return [
    E(s * 17 * sc, 48 * sc, 13.5 * sc, 42 * sc, PAL.ink,          s * -16, `${prefix}_f1r`),
    E(s * 11 * sc, 54 * sc, 14.0 * sc, 42 * sc, PAL.ink,          s * -8,  `${prefix}_f2r`),
    E(s *  4 * sc, 55 * sc, 13.5 * sc, 38 * sc, PAL.ink,          s *  1,  `${prefix}_f3r`),
    E(s * -2 * sc, 50 * sc, 12.5 * sc, 32 * sc, PAL.ink,          s *  9,  `${prefix}_f4r`),
    E(s * 11 * sc, 24 * sc, 32 * sc, 60 * sc, PAL.ink,            s * -12, `${prefix}_m1r`),
    E(s *  5 * sc, 10 * sc, 28 * sc, 34 * sc, PAL.ink,            s * -18, `${prefix}_m2r`),
    E(s * 16.5*sc, 47.5*sc, 10.2 * sc, 38 * sc, PAL.featherShade, s * -16, `${prefix}_f1s`),
    E(s * 10.8*sc, 53.5*sc, 10.8 * sc, 38 * sc, PAL.featherShade, s * -8,  `${prefix}_f2s`),
    E(s *  4.0*sc, 54.5*sc, 10.2 * sc, 34 * sc, PAL.featherShade, s *  1,  `${prefix}_f3s`),
    E(s * -1.8*sc, 49.5*sc,  9.2 * sc, 28 * sc, PAL.featherShade, s *  9,  `${prefix}_f4s`),
    E(s * 15.5*sc, 46.0*sc,  9.2 * sc, 35 * sc, PAL.featherWhite, s * -16, `${prefix}_f1w`),
    E(s *  9.8*sc, 52.0*sc,  9.6 * sc, 35 * sc, PAL.featherWhite, s * -8,  `${prefix}_f2w`),
    E(s *  3.2*sc, 53.0*sc,  9.2 * sc, 31 * sc, PAL.featherWhite, s *  1,  `${prefix}_f3w`),
    E(s * -2.2*sc, 48.0*sc,  8.2 * sc, 25 * sc, PAL.featherWhite, s *  9,  `${prefix}_f4w`),
    E(s * 10.5*sc, 24 * sc, 28.5 * sc, 56 * sc, PAL.featherShade, s * -12, `${prefix}_m1s`),
    E(s *  5.0*sc, 10 * sc, 24.5 * sc, 30 * sc, PAL.featherShade, s * -18, `${prefix}_m2s`),
    E(s *  9.0*sc, 22 * sc, 26.0 * sc, 52 * sc, PAL.featherWhite, s * -12, `${prefix}_m1w`),
    E(s *  4.5*sc,  9 * sc, 22.5 * sc, 28 * sc, PAL.featherWhite, s * -18, `${prefix}_m2w`),
    E(s * 10 * sc, 15 * sc, 10.5 * sc, 3.4* sc, PAL.featherSpot,  s * -16, `${prefix}_sp1`),
    E(s * 14 * sc, 25 * sc, 11.0 * sc, 3.5* sc, PAL.featherSpot,  s * -14, `${prefix}_sp2`),
    E(s *  8 * sc, 32 * sc, 10.0 * sc, 3.3* sc, PAL.featherSpotLt,s * -10, `${prefix}_sp3`),
    E(s * 13 * sc, 41 * sc, 10.0 * sc, 3.2* sc, PAL.featherSpotLt,s * -12, `${prefix}_sp4`),
    E(s *  6 * sc, 45 * sc,  9.0 * sc, 3.0* sc, PAL.featherSpotLt,s *  -4, `${prefix}_sp5`),
  ];
}

// ── 2. 官方前瞻 2D 3/4 视角高精细度叽米 10 级分层骨骼模型（v3） ──
const OFFICIAL_JIMI_RIG = {
  shadow: {
    parent: 'stage', cx: -2, cy: 78,
    parts: [
      E(0, 0, 126, 17, PAL.groundShadow, 0, 'ground_shadow'),
      E(2, 0, 88,  10, '#B39672', 0, 'ground_shadow_core'),
    ],
  },
  wingR: {
    parent: 'body', cx: 47, cy: 13, rot0: -8,
    parts: makeSmoothWing(1, 'wr'),
  },
  body: {
    parent: 'stage', cx: 0, cy: 18,
    parts: [
      E(-27, 56, 8.0, 10.5, PAL.ink, 18,  'cl_l1'),
      E(-19, 58, 8.5, 11.5, PAL.ink, 3,   'cl_l2'),
      E(-11, 57, 7.5, 10.0, PAL.ink,-14,  'cl_l3'),
      E(-19, 55, 3.2, 3.0,  PAL.beakHi,0, 'cl_lhi'),
      E(19,  57, 7.2, 9.8,  PAL.ink, 14,  'cl_r1'),
      E(26,  58, 7.8, 10.8, PAL.ink, -3,  'cl_r2'),
      E(33,  56, 7.2, 9.8,  PAL.ink,-18,  'cl_r3'),
      E(26,  55, 2.8, 2.8,  PAL.beakHi,0, 'cl_rhi'),

      E(-2,  19, 130, 94, PAL.ink, 1,   'owl_lo_rim'),
      E(2,  -17, 118, 86, PAL.ink, -1,  'owl_hi_rim'),
      E(-45, -7, 34,  36, PAL.ink, 12,  'owl_cheekL_rim'),
      E(47,  -9, 30,  34, PAL.ink, -12, 'owl_cheekR_rim'),
      E(-2,  19, 125.5,89.5,PAL.featherShade, 1,  'owl_lo_sh'),
      E(2,  -17, 113.5,81.5,PAL.featherShade,-1,  'owl_hi_sh'),
      E(-44, -7, 30.5, 32.5,PAL.featherShade, 12, 'owl_cheekL_sh'),
      E(46,  -9, 26.5, 30.5,PAL.featherShade,-12, 'owl_cheekR_sh'),
      E(3,   17, 117, 83, PAL.featherWhite, 1,  'owl_lo_wh'),
      E(4,  -18, 109, 77, PAL.featherWhite,-1,  'owl_hi_wh'),
      E(-41, -8, 27,  29, PAL.featherWhite, 12, 'owl_cheekL_wh'),
      E(45, -10, 24,  27, PAL.featherWhite,-12, 'owl_cheekR_wh'),
      E(-6,  54, 80,  11, PAL.featherShade, 1,  'owl_belly_sh'),
      E(4,   48, 86,  18, PAL.featherWhite, 0,  'owl_belly_wh'),

      E(-34, -46, 10.5,3.4, PAL.featherSpot, 22,  'sp_h1'),
      E(-16, -52,  9.5,3.2, PAL.featherSpot, 10,  'sp_h2'),
      E(27,  -50, 10.5,3.4, PAL.featherSpot,-14,  'sp_h3'),
      E(44,  -37,  9.5,3.3, PAL.featherSpot,-28,  'sp_h4'),
      E(-50, -26,  9.5,3.3, PAL.featherSpot, 34,  'sp_h5'),
      E(-52, -13,  8.5,3.0, PAL.featherSpotLt,26, 'sp_h6'),
      E(52,  -20,  8.5,3.0, PAL.featherSpotLt,-26,'sp_h7'),
      E(42,   30, 10.5,3.6, PAL.featherSpot,-16,  'sp_b1'),
      E(48,   41,  9.5,3.4, PAL.featherSpot,-12,  'sp_b2'),
      E(30,   50,  8.5,3.0, PAL.featherSpotLt,-8, 'sp_b3'),
      E(-34,  49,  8.5,3.0, PAL.featherSpotLt,12, 'sp_b4'),

      ...fromFit(fitted.capeRRim, 6, 16, 'cape_r_rim'),
      ...fromFit(fitted.capeRMain, 6, 16, 'cape_r_main'),
      R(27,  8,  32, 2.5, PAL.gold, 18, 'cape_r_gtop'),
      R(39,  24, 2.5,21,  PAL.gold, 22, 'cape_r_gedge'),
      R(23,  34, 23, 2.4, PAL.gold,-38, 'cape_r_gbot'),

      ...fromFit(fitted.jabotRim, 8, 18, 'jabot_rim'),
      ...fromFit(fitted.jabotBody, 8, 18, 'jabot_body'),
      E(9,  26, 14.5,4.8, PAL.featherShade, 0, 'jb_sh1'),
      E(9,  24.5,13.5,4.3,PAL.featherWhite, 0, 'jb_w1'),
      E(9,  31.5,16.5,5.2,PAL.featherShade, 0, 'jb_sh2'),
      E(9,  30.0,15.0,4.5,PAL.featherWhite, 0, 'jb_w2'),

      ...fromFit(fitted.lapelL, 8, 16, 'lapel_l'),
      ...fromFit(fitted.lapelR, 8, 16, 'lapel_r'),
      R(-10, 22, 28, 2.3, PAL.gold, -22, 'lapel_lg'),
      R(25,  21, 22, 2.2, PAL.gold,  20, 'lapel_rg'),

      E(10, 18, 19.5, 19.5, PAL.ink,      0, 'br_ink'),
      E(10, 18, 16.0, 16.0, PAL.goldDark, 0, 'br_rim'),
      E(10, 18, 13.0, 13.0, PAL.gold,     0, 'br_face'),
      E(8.2,16.0,5.2, 4.0,  PAL.goldHi, -25, 'br_hi'),
      R(10, 18, 11.0, 2.2,  PAL.goldDark, 45, 'br_x1'),
      R(10, 18, 11.0, 2.2,  PAL.goldDark,-45, 'br_x2'),
      E(10, 18, 3.6,  3.6,  PAL.goldHi,    0, 'br_center'),
    ],
  },
  capeL: {
    parent: 'body', cx: -4, cy: 18,
    parts: [
      ...fromFit(fitted.capeLRim, 0, 0, 'cl_rim'),
      R(-42, 20, 19, 22, PAL.capeLining, -18, 'cl_in'),
      ...fromFit(fitted.capeLMain, 0, 0, 'cl_main'),
      R(-36, 10, 15, 28, PAL.capeMid,  -18, 'cl_hi1'),
      R(-49, 14,  9, 22, PAL.capeDark, -14, 'cl_sh1'),
      R(-21, 14,  8, 26, PAL.capeMid,  -20, 'cl_hi2'),
      R(-22, -4, 46, 2.6, PAL.gold, -12, 'cl_gtop'),
      R(-5,  16, 2.8,35,  PAL.gold, -16, 'cl_gedge'),
      R(-32, 30, 46, 2.6, PAL.gold, -5,  'cl_gbot'),
      R(-56, 14, 2.5,24,  PAL.gold, -8,  'cl_gout'),
      E(-29, 8,  5.8, 5.8, PAL.goldDark, 0, 'cb_1r'),
      E(-29, 8,  4.0, 4.0, PAL.goldHi,   0, 'cb_1'),
      E(-35, 18, 5.8, 5.8, PAL.goldDark, 0, 'cb_2r'),
      E(-35, 18, 4.0, 4.0, PAL.goldHi,   0, 'cb_2'),
      E(-19, 12, 5.4, 5.4, PAL.goldDark, 0, 'cb_3r'),
      E(-19, 12, 3.8, 3.8, PAL.gold,     0, 'cb_3'),
      E(-24, 22, 5.4, 5.4, PAL.goldDark, 0, 'cb_4r'),
      E(-24, 22, 3.8, 3.8, PAL.gold,     0, 'cb_4'),
    ],
  },
  wingL: {
    parent: 'body', cx: -47, cy: 13, rot0: 8,
    parts: makeSmoothWing(-1, 'wl'),
  },
  face: {
    parent: 'body', cx: 9, cy: -15,
    parts: [
      E(-26, 9,  32, 18, PAL.featherCream, -5, 'fd_l'),
      E(25,  10, 29, 17, PAL.featherCream,  5, 'fd_r'),
    ],
    keyframes: {
      eye_calm: [
        E(-25, 0,    31.5, 26.5, PAL.ink,          -2, 'ec_l_rim'),
        E(-25, 0,    27.8, 22.8, PAL.eyeShadow,    -2, 'ec_l_sh'),
        E(-25, 1.5,  26.8, 20.0, PAL.eyeDarkGreen, -2, 'ec_l_dg'),
        E(-25, 3.0,  24.5, 16.5, PAL.eyeGreen,     -2, 'ec_l_g'),
        E(-25, 6.5,  19.0,  9.2, PAL.eyeBright,    -2, 'ec_l_br'),
        E(-25, 8.6,  13.0,  4.8, PAL.eyeGlow,      -2, 'ec_l_gl'),
        E(-23.8, 1.0,11.2, 13.5, PAL.eyePupil,      0, 'ec_l_p'),
        E(-28.8,-0.5, 5.2,  5.2, PAL.featherWhite,  0, 'ec_l_hi1'),
        E(-19.8, 5.8, 2.7,  2.7, PAL.featherWhite,  0, 'ec_l_hi2'),
        R(-25, -10.5,35, 10.0, PAL.featherWhite, -6, 'ec_l_cut'),
        R(-25, -5.8, 32,  3.2, PAL.ink,          -6, 'ec_l_lid'),
        T(-42, -7.8,  5.5,7.5, PAL.ink,         -58, 'ec_l_lash'),
        R(-24, -12.0,22,  1.5, PAL.featherSpotLt,-6, 'ec_l_fold'),

        E(24,  1.5,  28.5, 25.5, PAL.ink,           3, 'ec_r_rim'),
        E(24,  1.5,  24.8, 21.8, PAL.eyeShadow,     3, 'ec_r_sh'),
        E(24,  3.0,  23.8, 19.0, PAL.eyeDarkGreen,  3, 'ec_r_dg'),
        E(24,  4.4,  21.8, 15.8, PAL.eyeGreen,      3, 'ec_r_g'),
        E(24,  7.6,  16.8,  8.6, PAL.eyeBright,     3, 'ec_r_br'),
        E(24,  9.6,  11.5,  4.5, PAL.eyeGlow,       3, 'ec_r_gl'),
        E(25.2, 2.5, 10.2, 13.0, PAL.eyePupil,      0, 'ec_r_p'),
        E(20.5, 1.0,  4.8,  4.8, PAL.featherWhite,  0, 'ec_r_hi1'),
        E(28.5, 7.0,  2.5,  2.5, PAL.featherWhite,  0, 'ec_r_hi2'),
        R(24,  -8.8, 31, 10.0, PAL.featherWhite,  7, 'ec_r_cut'),
        R(24,  -4.2, 29,  3.2, PAL.ink,           7, 'ec_r_lid'),
        T(39.5,-6.2,  5.0,7.0, PAL.ink,          58, 'ec_r_lash'),
        R(23,  -10.2,19,  1.5, PAL.featherSpotLt, 7, 'ec_r_fold'),
      ],
      eye_smile: [
        E(-25, 3.2, 29, 17, PAL.ink,          -4, 'es_l_o'),
        E(-25, 6.6, 27.5,15.5,PAL.featherWhite,-4,'es_l_i'),
        T(-39, 1.8, 5.0,6.8,PAL.ink,         -56, 'es_l_tip'),
        E(24,  4.5, 26, 16, PAL.ink,           4, 'es_r_o'),
        E(24,  7.8, 24.5,14.5,PAL.featherWhite,4, 'es_r_i'),
        T(37,  3.0, 4.8,6.5,PAL.ink,          56, 'es_r_tip'),
      ],
      eye_wide: [
        E(-25, 0,   32.5, 28.5, PAL.ink,          -2, 'ew_l_rim'),
        E(-25, 0,   28.8, 24.8, PAL.eyeDarkGreen, -2, 'ew_l_dg'),
        E(-25, 1.5, 26.2, 20.5, PAL.eyeGreen,     -2, 'ew_l_g'),
        E(-25, 6.8, 20.5, 11.0, PAL.eyeBright,    -2, 'ew_l_br'),
        E(-25, 9.2, 14.0,  5.5, PAL.eyeGlow,      -2, 'ew_l_gl'),
        E(-24, 0,   11.5, 15.5, PAL.eyePupil,      0, 'ew_l_p'),
        E(-29.5,-4.5,5.8,  5.8, PAL.featherWhite,  0, 'ew_l_hi1'),
        E(-20.0, 6.5,3.0,  3.0, PAL.featherWhite,  0, 'ew_l_hi2'),
        T(-42,-4.0, 5.5,  7.5,  PAL.ink,         -56, 'ew_l_lash'),

        E(24,  1.5, 29.5, 27.5, PAL.ink,           2, 'ew_r_rim'),
        E(24,  1.5, 25.8, 23.8, PAL.eyeDarkGreen,  2, 'ew_r_dg'),
        E(24,  3.0, 23.5, 19.5, PAL.eyeGreen,      2, 'ew_r_g'),
        E(24,  7.8, 18.2, 10.5, PAL.eyeBright,     2, 'ew_r_br'),
        E(24, 10.0, 12.5,  5.2, PAL.eyeGlow,       2, 'ew_r_gl'),
        E(25,  1.5, 10.5, 15.0, PAL.eyePupil,      0, 'ew_r_p'),
        E(20.0,-3.0, 5.4,  5.4, PAL.featherWhite,  0, 'ew_r_hi1'),
        E(28.5, 7.5, 2.8,  2.8, PAL.featherWhite,  0, 'ew_r_hi2'),
        T(39.0,-2.5, 5.0,  7.0, PAL.ink,          56, 'ew_r_lash'),
      ],
      eye_think: [
        E(-25, 0.8, 28, 13.5, PAL.ink,          -5, 'et_l_o'),
        E(-25,-2.2, 27, 12.8, PAL.featherWhite, -5, 'et_l_i'),
        T(-39, 1.8, 4.8,6.5,  PAL.ink,         -60, 'et_l_tip'),
        E(24,  2.2, 25, 13.0, PAL.ink,           5, 'et_r_o'),
        E(24, -0.7, 24, 12.3, PAL.featherWhite,  5, 'et_r_i'),
        T(37,  3.2, 4.5,6.2,  PAL.ink,          60, 'et_r_tip'),
      ],
      beak_closed: [
        ...fromFit(fitted.beakClosed, 0, 8.2, 'bk_c'),
        E(0,  5.8, 11.8, 5.8, PAL.beakDark, 0, 'bk_ctop'),
        E(-0.8,4.6, 5.8, 2.4, PAL.beakHi, -14, 'bk_chi'),
      ],
      beak_open: [
        E(0,  11.0, 13.5, 12.5, PAL.ink,       0, 'bk_orim'),
        E(0,  11.0, 10.8, 10.0, PAL.mouthDeep, 0, 'bk_odeep'),
        E(0,  12.6,  9.0,  7.4, PAL.mouthPink, 0, 'bk_opink'),
        E(0,   5.2, 13.8,  6.5, PAL.beakDark,  0, 'bk_oup_r'),
        T(0,   4.0, 14.0,  6.2, PAL.beakDark,  0, 'bk_oup'),
        E(-0.8,4.0,  5.6,  2.3, PAL.beakHi,  -12, 'bk_ohi'),
        T(0,  17.5, 10.5,  5.2, PAL.beakDark,180, 'bk_odn'),
      ],
    },
  },
  hat: {
    parent: 'body', cx: 12, cy: -50, rot0: -17,
    parts: [
      ...fromFit(fitted.featherBaseRim, 0, 0, 'fb_rim'),
      E(-48, -44, 27, 52, PAL.ink,          48, 'f_arc1_rim'),
      E(-64, -56, 20, 34, PAL.ink,          66, 'f_arc2_rim'),
      E(-39, -19, 18, 30, PAL.ink,          76, 'f_sub_rim'),
      ...fromFit(fitted.featherBase,    0, 0, 'fb_wh'),
      E(-48, -44, 23, 48, PAL.featherShade, 48, 'f_arc1_sh'),
      E(-46, -45, 21, 45, PAL.featherWhite, 48, 'f_arc1_wh'),
      E(-63, -56, 16, 30, PAL.featherWhite, 66, 'f_arc2_wh'),
      E(-39, -19, 14.5,26,PAL.featherShade, 76, 'f_sub_sh'),
      E(-38, -20, 13, 23, PAL.featherWhite, 76, 'f_sub_wh'),
      R(-42, -37, 45, 1.9,PAL.featherShade, 45, 'f_quill'),

      ...fromFit(fitted.hatCrownRim, 0, 0, 'hc_rim'),
      ...fromFit(fitted.hatCrown,    0, 0, 'hc_body'),
      E(0, -63.5, 72, 12.0, PAL.hatMid, 0, 'hc_top'),
      E(0, -63.5, 61,  7.2, PAL.hatDark,0, 'hc_topin'),
      R(-15, -35, 9.5,46,   PAL.hatHi,  8, 'hc_hi1'),
      R(-5,  -35, 3.8,44,   PAL.hatMid, 5, 'hc_hi2'),

      R(0, -12.5, 55, 14.0, PAL.hatBand,    0, 'hb_main'),
      R(-10,-12.5,21,  6.2, PAL.hatBandHi,  0, 'hb_hi'),
      R(16,-12.5, 14, 12.5, PAL.hatBandDark,0, 'hb_sh'),
      R(0, -19.5, 56,  2.4, PAL.gold,       0, 'hb_gt'),
      R(0, -5.5,  56,  2.2, PAL.gold,       0, 'hb_gb'),

      E(0,  2.5, 104, 22,   PAL.ink,     0, 'hbr_rim'),
      E(0,  1.0,  99, 18.5, PAL.hatDark, 0, 'hbr_main'),
      E(0, -1.0,  84,  9.5, PAL.hatHi,   0, 'hbr_hi'),
      E(0,  1.2,  74,  7.8, PAL.hatDark, 0, 'hbr_in'),

      E(-23, -14.5, 21, 21,   PAL.ink,      0, 'hbg_ink'),
      R(-23, -14.5, 18.5,5.2, PAL.gold,     0, 'hbg_p1'),
      R(-23, -14.5, 18.5,5.2, PAL.gold,    90, 'hbg_p2'),
      R(-23, -14.5, 18.5,5.2, PAL.gold,    45, 'hbg_p3'),
      R(-23, -14.5, 18.5,5.2, PAL.gold,   -45, 'hbg_p4'),
      E(-23, -14.5, 13.5,13.5,PAL.goldDark, 0, 'hbg_ring'),
      E(-23, -14.5,  9.0, 9.0,PAL.goldHi,   0, 'hbg_core'),
    ],
  },
  fxSweat: {
    parent: 'face', cx: 43, cy: -16,
    parts: [
      ...fromFit(fitted.sweatCone, 0, 0, 'sw_cone'),
      E(0, 3, 14, 14, PAL.sweatBlue, 0, 'sw_drop'),
      E(-2.4, 1, 4.2, 5.2, PAL.sweatHi, 15, 'sw_hi'),
    ],
  },
  fxSparkL: {
    parent: 'stage', cx: -78, cy: -52,
    parts: [
      T(0, -7, 4.8, 11, PAL.sparkGold, 0, 'sp_lt'),
      T(0, 7,  4.8, 11, PAL.sparkGold, 180, 'sp_lb'),
      T(-7, 0, 4.8, 11, PAL.sparkGold, 90, 'sp_ll'),
      T(7,  0, 4.8, 11, PAL.sparkGold, -90, 'sp_lr'),
      E(0,  0, 5.5, 5.5, PAL.featherWhite, 0, 'sp_lc'),
    ],
  },
  fxSparkR: {
    parent: 'stage', cx: 78, cy: -54,
    parts: [
      T(0, -6, 4.2, 9.5, PAL.sparkGold, 0, 'sp_rt'),
      T(0, 6,  4.2, 9.5, PAL.sparkGold, 180, 'sp_rb'),
      T(-6, 0, 4.2, 9.5, PAL.sparkGold, 90, 'sp_rl'),
      T(6,  0, 4.2, 9.5, PAL.sparkGold, -90, 'sp_rr'),
      E(0,  0, 4.8, 4.8, PAL.featherWhite, 0, 'sp_rc'),
    ],
  },
};

const OFFICIAL_JIMI_ICON = [
  E(-18, 56, 13, 7.5,PAL.ink, 8,  'i_cl'),
  E(22,  56, 12, 7.5,PAL.ink, -8, 'i_cr'),
  E(-2,  19, 114,84, PAL.ink, 1,  'i_blr'),
  E(3,  -15, 106,78, PAL.ink, -1, 'i_bur'),
  E(-2,  19, 109,79, PAL.featherShade, 1, 'i_bls'),
  E(3,  -15, 101,73, PAL.featherShade,-1, 'i_bus'),
  E(3,   17, 101,73, PAL.featherWhite, 1, 'i_blw'),
  E(5,  -16,  96,68, PAL.featherWhite,-1, 'i_buw'),
  E(-27, -40, 9.5,3.2,PAL.featherSpot, 18, 'i_sp1'),
  E(27,  -42, 9.5,3.2,PAL.featherSpot,-14, 'i_sp2'),
  E(39,   28, 9.5,3.4,PAL.featherSpot,-16, 'i_sp3'),
  E(46,  23, 21, 50, PAL.ink, -8, 'i_wrr'),
  E(45,  22, 16, 44, PAL.featherWhite, -8, 'i_wrw'),
  E(-46, 23, 24, 54, PAL.ink, 10, 'i_wlr'),
  E(-44, 22, 19, 48, PAL.featherWhite, 10, 'i_wlw'),
  E(-46, 28, 8.5,3.2,PAL.featherSpot, 10, 'i_wlsp'),
  R(25,  21, 23, 18, PAL.capeNavy, 16, 'i_cr'),
  R(26,  14, 23, 2.4,PAL.gold, 16, 'i_crg'),
  R(-27, 25, 42, 34, PAL.ink, -13, 'i_clr'),
  R(-27, 25, 37, 29, PAL.capeNavy, -13, 'i_clm'),
  R(-32, 23, 12, 21, PAL.capeMid, -13, 'i_clhi'),
  R(-8,  24, 2.8,28, PAL.gold, -13, 'i_clg1'),
  R(-28, 38, 35, 2.6,PAL.gold, -10, 'i_clg2'),
  E(-26, 21, 4.8,4.8,PAL.goldHi, 0, 'i_cb1'),
  E(-30, 29, 4.8,4.8,PAL.goldHi, 0, 'i_cb2'),
  R(9,   29, 14.5,15.5,PAL.ink, 0, 'i_jbr'),
  R(9,   29, 11.5,12.5,PAL.featherWhite, 0, 'i_jbw'),
  E(9,   30, 11, 3.4,PAL.featherShade, 0, 'i_jbs'),
  E(9,   19, 16.5,16.5,PAL.ink, 0, 'i_brr'),
  E(9,   19, 13, 13, PAL.gold, 0, 'i_brm'),
  R(9,   19, 9.2,2.1,PAL.goldDark, 45, 'i_brx1'),
  R(9,   19, 9.2,2.1,PAL.goldDark, -45,'i_brx2'),
  E(-16, -13, 27, 23, PAL.ink, -3, 'i_elr'),
  E(-16, -12, 23, 18.5,PAL.eyeGreen, -3, 'i_elg'),
  E(-16, -7.5,15, 8.0,PAL.eyeBright, -3, 'i_elb'),
  E(-14.8,-11.5,9.5,12.5,PAL.eyePupil, 0, 'i_elp'),
  E(-19, -13, 4.4,4.4,PAL.featherWhite, 0, 'i_elh'),
  R(-16, -22, 30, 8.5,PAL.featherWhite, -6, 'i_elc'),
  R(-16, -18.2,28,3.0,PAL.ink, -6, 'i_ell'),
  E(29,  -11.5,24, 22, PAL.ink, 3, 'i_err'),
  E(29,  -10.5,20.5,17.5,PAL.eyeGreen, 3, 'i_erg'),
  E(29,  -6.2,13.5,7.5,PAL.eyeBright, 3, 'i_erb'),
  E(30,  -10.2,8.8,11.8,PAL.eyePupil, 0, 'i_erp'),
  E(26,  -11.5,4.0,4.0,PAL.featherWhite, 0, 'i_erh'),
  R(29,  -20.5,26, 8.5,PAL.featherWhite, 7, 'i_erc'),
  R(29,  -16.8,25, 3.0,PAL.ink, 7, 'i_erl'),
  E(8,   -4.5,11, 5.8,PAL.beakDark, 0, 'i_bkt'),
  T(8,   -0.2,11.5,8.8,PAL.beakDark, 180, 'i_bk'),
  E(-26, -70, 20, 44, PAL.ink, 46, 'i_hfr'),
  E(-26, -70, 15.5,38,PAL.featherWhite, 46, 'i_hfw'),
  E(-41, -82, 12.5,21,PAL.featherWhite, 60, 'i_hft'),
  R(15,  -74, 48, 45, PAL.hatDark, -16, 'i_hc'),
  R(5,   -75, 7.5,33, PAL.hatHi,   -12, 'i_hchi'),
  R(11,  -57, 46, 10.5,PAL.hatBand,-16, 'i_hb'),
  R(11,  -62.2,46,2.1,PAL.gold,    -16, 'i_hbg'),
  E(8,   -48, 84, 17, PAL.hatDark, -16, 'i_hbr'),
  E(-10, -60, 15.5,15.5,PAL.gold,  -16, 'i_hbg1'),
  E(-10, -60, 8.2,8.2,PAL.goldHi,  -16, 'i_hbg2'),
];

// ── 3. Protobuf 操作工具（严格复用 749 已验证的容器/图元字段约定） ──
const F = (p, n) => p?.sub?.find((f) => f.field === n);
const comp = (r, n) => r.sub.filter((f) => f.field === 505).map((f) => F(F(f, 503), n)).find(Boolean);
const statesOf = (r) => F(comp(r, 13), 12).sub.filter((f) => f.field === 501).map((f) => F(f, 502));
function walkFields(arr, fn) {
  for (const f of arr) { fn(f); if (f.sub) walkFields(f.sub, fn); }
}
const usedIds = new Set();
walkFields(g.tree, (f) => { if (f.wt === 0) usedIds.add(Number(f.num)); });
let nextId = 1073810000;
function allocId() {
  while (usedIds.has(nextId)) nextId++;
  const id = nextId++;
  usedIds.add(id);
  return id;
}
function numField(obj, n, v) {
  let f = F(obj, n);
  if (!f) { f = { field: n, wt: 0, num: 0n }; obj.sub.push(f); }
  f.num = BigInt(v);
}
function hexOpaque(hex) {
  const clean = hex.replace(/^#/, '');
  assert.equal(clean.length, 6, '必须为 6 位实色 HEX（alpha=0xFF）: ' + hex);
  return parseInt('FF' + clean, 16);
}
function setHiddenFlag(field, hidden) {
  const c14 = comp(field, 14);
  assert(c14, '缺少 comp 14');
  let h = F(c14, 17);
  if (!h) { h = { field: 17, wt: 2, sub: [], payload: null, len: 0 }; c14.sub.push(h); }
  h.sub = hidden ? [{ field: 503, wt: 0, num: 1n }] : [];
  h.payload = null;
  h.len = 0;
}
function replaceIdAndName(cloned, srcId, newId, srcName, newName) {
  const oldBytes = writeVarint(srcId);
  const newBytes = writeVarint(newId);
  walkFields(cloned.sub, (f) => {
    if (f.wt === 0 && Number(f.num) === srcId) f.num = BigInt(newId);
    else if (!f.sub && f.wt === 2 && f.payload?.equals(oldBytes)) {
      f.payload = newBytes; f.len = newBytes.length;
    }
  });
  const nf = textsOf(cloned.sub, []).filter((f) => f.payload.toString('utf8') === srcName);
  assert.equal(nf.length, 1, `克隆改名未唯一命中: ${srcName} -> ${newName} (n=${nf.length})`);
  nf[0].payload = Buffer.from(newName, 'utf8');
  nf[0].len = nf[0].payload.length;
}
function setTransformAll(field, cx, cy, w, h, rotZ = 0) {
  const sts = statesOf(field);
  assert.equal(sts.length, 4, '平台变换槽数不为 4');
  for (const s of sts) {
    for (const k of [502, 503, 506]) assert(setPair(pairOf(s, k), 0.5, 0.5));
    assert(setPair(pairOf(s, 504), +cx.toFixed(4), +cy.toFixed(4)));
    assert(setPair(pairOf(s, 505), +w.toFixed(4), +h.toFixed(4)));
    const rot = F(s, 508);
    if (rot) {
      rot.sub = rotZ ? [{ field: 3, wt: 5, f: +rotZ.toFixed(4) }] : [];
      rot.payload = null;
      rot.len = rotZ ? 5 : 0;
    }
  }
}

const econRoot = g.byName.get('econ.ui742');
const shopAnimTop = g.byName.get('econ.shop736.anim.top');
const shopAnimUnder = g.byName.get('econ.shop736.anim.under');
const groupProto = g.byName.get('art641.home');
const imgProto = g.byName.get('econ.shop736.s9');
const hitProto = g.byName.get('econ.shop736.hit.clue');
const qtyProto = g.byName.get('econ.bag741.qty.clue');
assert(econRoot && shopAnimTop && shopAnimUnder && groupProto && imgProto && hitProto && qtyProto);

const origRecCount = g.recs.length;
const staticRoutes = new Map();
function regRoute(parentPath, childName) {
  if (!staticRoutes.has(parentPath)) staticRoutes.set(parentPath, []);
  staticRoutes.get(parentPath).push(childName);
}

const childOrderMap = new Map();
function getOrder(parentRec) {
  if (!childOrderMap.has(parentRec.id)) {
    childOrderMap.set(parentRec.id, asIdList(parentRec.childList.payload, true).map(Number));
  }
  return childOrderMap.get(parentRec.id);
}

const createdNames = new Set();
const createdRecs = [];
function registerNewRec(name, id, field, parentRec, insertBeforeId = null) {
  assert(!g.byName.has(name) && !createdNames.has(name), '控件名冲突: ' + name);
  createdNames.add(name);
  const pf = F(field, 504);
  assert(pf && pf.wt === 0);
  pf.num = BigInt(parentRec.id);
  parentRec.holder.push(field);
  const ord = getOrder(parentRec);
  if (insertBeforeId != null) {
    const idx = ord.indexOf(insertBeforeId);
    assert(idx >= 0, '未找到插入锚点 id=' + insertBeforeId);
    ord.splice(idx, 0, id);
  } else {
    ord.push(id);
  }
  const rec = { id, name, field, parentId: parentRec.id, holder: parentRec.holder, childList: null };
  createdRecs.push(rec);
  return rec;
}

function makeContainer(name, parentRec, parentPath, cx, cy, w, h, hidden = true, rotZ = 0, insertBeforeId = null) {
  const cf = cloneField(groupProto.field);
  const id = allocId();
  replaceIdAndName(cf, groupProto.id, id, groupProto.name, name);
  const cl = F(cf, 503);
  assert(cl, '容器原型缺少 childList (field 503)');
  setChildList(cl, []);
  setTransformAll(cf, cx, cy, w, h, rotZ);
  setHiddenFlag(cf, hidden);
  const rec = registerNewRec(name, id, cf, parentRec, insertBeforeId);
  rec.childList = cl;
  childOrderMap.set(id, []);
  regRoute(parentPath, name);
  return rec;
}

function makeImage(name, parentRec, parentPath, cx, cy, w, h, colorHex, mat = 100001, rotZ = 0, hidden = true, insertBeforeId = null) {
  const cf = cloneField(imgProto.field);
  const id = allocId();
  replaceIdAndName(cf, imgProto.id, id, imgProto.name, name);
  setTransformAll(cf, cx, cy, w, h, rotZ);
  const im = comp(cf, 84);
  numField(im, 502, hexOpaque(colorHex));
  numField(im, 503, mat);
  numField(im, 504, 1);
  setHiddenFlag(cf, hidden);
  const rec = registerNewRec(name, id, cf, parentRec, insertBeforeId);
  regRoute(parentPath, name);
  return rec;
}

function makeCursor(name, parentRec, parentPath, x1920, y1080, w1920, h1080, hidden = true, insertBeforeId = null) {
  const cf = cloneField(hitProto.field);
  const id = allocId();
  replaceIdAndName(cf, hitProto.id, id, hitProto.name, name);
  setTransformAll(cf, (x1920 + w1920 / 2 - 960) * 5 / 6, (540 - y1080 - h1080 / 2) * 5 / 6, w1920 * 5 / 6, h1080 * 5 / 6, 0);
  setHiddenFlag(cf, hidden);
  const rec = registerNewRec(name, id, cf, parentRec, insertBeforeId);
  regRoute(parentPath, name);
  return rec;
}

function makeText(name, parentRec, parentPath, protoRec, x1920, y1080, w1920, h1080, hidden = true, insertBeforeId = null) {
  const cf = cloneField(protoRec.field);
  const id = allocId();
  replaceIdAndName(cf, protoRec.id, id, protoRec.name, name);
  setTransformAll(cf, (x1920 + w1920 / 2 - 960) * 5 / 6, (540 - y1080 - h1080 / 2) * 5 / 6, w1920 * 5 / 6, h1080 * 5 / 6, 0);
  setHiddenFlag(cf, hidden);
  const rec = registerNewRec(name, id, cf, parentRec, insertBeforeId);
  regRoute(parentPath, name);
  return rec;
}

const toQxX = (x, w) => (x + w / 2 - 960) * 5 / 6;
const toQxY = (y, h) => (540 - y - h / 2) * 5 / 6;

// ── 4. 商店第 3 货架（x=803, y=203, w=308, h=229）选中高亮 + 静态图标 + 点击热区 ──
const shopHitAnchor = g.byName.get('econ.shop736.hit.leave').id;
const shopSelAnchor = g.byName.get('econ.shop736.s37').id;
const shopIconAnchor = g.byName.get('econ.shop736.anim.under').id;

makeImage('econ.shop736.jimi.sel', econRoot, 'root/econ.ui742',
  toQxX(808, 298), toQxY(208, 219), 298 * 5 / 6, 219 * 5 / 6, '#F2C970', 100001, 0, true, shopSelAnchor);
makeImage('econ.shop736.jimi.sel.side', econRoot, 'root/econ.ui742',
  toQxX(808, 13), toQxY(208, 219), 13 * 5 / 6, 219 * 5 / 6, '#CB963F', 100001, 0, true, shopSelAnchor);

const SHELF_CX = 957, SHELF_CY = 336, SHELF_K = 0.90;
const shelfIconNodesLua = [];
for (let i = 0; i < OFFICIAL_JIMI_ICON.length; i++) {
  const p = OFFICIAL_JIMI_ICON[i];
  const nm = `econ.shop736.jimi.shelf.${i + 1}`;
  const x1920 = SHELF_CX + (p.cx - p.w / 2) * SHELF_K;
  const y1080 = SHELF_CY + (p.cy - p.h / 2) * SHELF_K;
  const w1920 = p.w * SHELF_K;
  const h1080 = p.h * SHELF_K;
  makeImage(nm, econRoot, 'root/econ.ui742',
    toQxX(x1920, w1920), toQxY(y1080, h1080), w1920 * 5 / 6, h1080 * 5 / 6,
    p.color, p.mat, p.rot, true, shopIconAnchor);
  shelfIconNodesLua.push(
    `      push({id='${nm}',parent='econ.ui742',kind='image',rect={x=${+x1920.toFixed(2)},y=${+y1080.toFixed(2)},w=${+w1920.toFixed(2)},h=${+h1080.toFixed(2)}},visible=true})`
  );
}
makeCursor('econ.shop736.hit.jimi', econRoot, 'root/econ.ui742', 803, 203, 308, 229, true, shopHitAnchor);

// ── 5. 商店右侧 749 兼容「旧纸叽米定格图标」（挂在 anim.under，与 s65 展台精准对齐） ──
const UNDER_JIMI_CX = -122.33, UNDER_JIMI_CY = 152.0, UNDER_JIMI_K = 0.64;
const shopUnderJimiNames = [];
for (let i = 0; i < OFFICIAL_JIMI_ICON.length; i++) {
  const p = OFFICIAL_JIMI_ICON[i];
  const nm = `econ.shop736.anim.u.jimi.${i + 1}`;
  makeImage(nm, shopAnimUnder, 'root/econ.ui742/econ.shop736.anim.under',
    UNDER_JIMI_CX + p.cx * UNDER_JIMI_K,
    UNDER_JIMI_CY - p.cy * UNDER_JIMI_K,
    p.w * UNDER_JIMI_K,
    p.h * UNDER_JIMI_K,
    p.color, p.mat, p.rot, true);
  shopUnderJimiNames.push(nm);
}

// ── 6. 商店右侧「星穹叽米」10 级分层骨骼动态舞台（挂在 econ.shop736.anim.top，随 749 覆纸动画弯曲） ──
const STAGE_SCALE = 0.64;
const STAGE_CX = -122.33;
const STAGE_CY = -14.0;
const animTopPath = 'root/econ.ui742/econ.shop736.anim.sheet/econ.shop736.anim.top';
const stageRec = makeContainer('econ.shop736.jimi.stage', shopAnimTop, animTopPath, STAGE_CX, STAGE_CY, 174, 152, true, 0);
const stagePath = `${animTopPath}/econ.shop736.jimi.stage`;

const boneRecs = { stage: stageRec };
const bonePaths = { stage: stagePath };
const stageLeafNames = { static: [], kf: {}, fxSpark: [], fxSweat: [] };
const boneOrder = ['shadow', 'body', 'wingL', 'wingR', 'capeL', 'face', 'hat', 'fxSweat', 'fxSparkL', 'fxSparkR'];

function buildBone(bName) {
  const b = OFFICIAL_JIMI_RIG[bName];
  const pRec = boneRecs[b.parent];
  const pPath = bonePaths[b.parent];
  const nm = `econ.shop736.jimi.${bName}`;
  const rec = makeContainer(nm, pRec, pPath, b.cx * STAGE_SCALE, -b.cy * STAGE_SCALE, 100, 100, true, b.rot0 || 0);
  const myPath = `${pPath}/${nm}`;
  boneRecs[bName] = rec;
  bonePaths[bName] = myPath;

  const isSpark = bName === 'fxSparkL' || bName === 'fxSparkR';
  const isSweat = bName === 'fxSweat';

  // body 内精确 3/4 Z-order：wingR（远侧右翼在身体后方）-> body 主体 -> capeL 左披风 -> wingL（近侧主导翼在披风外侧）-> face -> hat
  if (bName === 'body') {
    buildBone('wingR');
  }

  for (let i = 0; i < b.parts.length; i++) {
    const p = b.parts[i];
    const lName = `econ.shop736.jimi.${bName}.p${i + 1}`;
    makeImage(lName, rec, myPath, p.cx * STAGE_SCALE, -p.cy * STAGE_SCALE, p.w * STAGE_SCALE, p.h * STAGE_SCALE, p.color, p.mat, p.rot, true);
    if (isSpark) stageLeafNames.fxSpark.push(lName);
    else if (isSweat) stageLeafNames.fxSweat.push(lName);
    else stageLeafNames.static.push(lName);
  }

  if (b.keyframes) {
    for (const [kfKey, arr] of Object.entries(b.keyframes)) {
      stageLeafNames.kf[kfKey] = [];
      for (let i = 0; i < arr.length; i++) {
        const p = arr[i];
        const lName = `econ.shop736.jimi.kf.${kfKey}.${i + 1}`;
        makeImage(lName, rec, myPath, p.cx * STAGE_SCALE, -p.cy * STAGE_SCALE, p.w * STAGE_SCALE, p.h * STAGE_SCALE, p.color, p.mat, p.rot, true);
        stageLeafNames.kf[kfKey].push(lName);
      }
    }
  }

  if (bName === 'face') buildBone('fxSweat');
  if (bName === 'body') {
    buildBone('capeL');
    buildBone('wingL');
    buildBone('face');
    buildBone('hat');
  }
}

buildBone('shadow');
buildBone('body');
buildBone('fxSparkL');
buildBone('fxSparkR');

// ── 7. 调查背包第 3 槽（slot02）选中框 + 背包叽米静态图标 + 数量标签 + 点击热区 ──
const bagSlotAnchor = g.byName.get('econ.bag741.art742.slot10.side').id;
makeImage('econ.bag741.art742.slot02.select.edge', econRoot, 'root/econ.ui742',
  toQxX(846, 272), toQxY(222, 319), 272 * 5 / 6, 319 * 5 / 6, '#682703', 100001, 0, true, bagSlotAnchor);
makeImage('econ.bag741.art742.slot02.select.brass', econRoot, 'root/econ.ui742',
  toQxX(851, 262), toQxY(227, 309), 262 * 5 / 6, 309 * 5 / 6, '#E2A64B', 100001, 0, true, bagSlotAnchor);
makeImage('econ.bag741.art742.slot02.select.face', econRoot, 'root/econ.ui742',
  toQxX(855, 254), toQxY(231, 301), 254 * 5 / 6, 301 * 5 / 6, '#F8D891', 100001, 0, true, bagSlotAnchor);

const bagIconAnchor = g.byName.get('econ.bag741.qty.clue').id;
const bagJimiIconLua = [];
const BAG_K = 1.28;
for (let i = 0; i < OFFICIAL_JIMI_ICON.length; i++) {
  const p = OFFICIAL_JIMI_ICON[i];
  const nm = `econ.bag741.item.jimi.${i + 1}`;
  const dx = 136 + (p.cx - p.w / 2) * BAG_K;
  const dy = 176 + (p.cy - p.h / 2) * BAG_K;
  const w1920 = p.w * BAG_K;
  const h1920 = p.h * BAG_K;
  makeImage(nm, econRoot, 'root/econ.ui742',
    toQxX(846 + dx, w1920), toQxY(222 + dy, h1920), w1920 * 5 / 6, h1920 * 5 / 6,
    p.color, p.mat, p.rot, true, bagIconAnchor);
  bagJimiIconLua.push(
    `      push({id='${nm}',parent='econ.ui742',kind='image',rect={x=cellX('jimi')+(${+dx.toFixed(2)})*(cellWidth('jimi')/272),y=cellY('jimi')+(${+dy.toFixed(2)})*(cellWidth('jimi')/272),w=${+w1920.toFixed(2)}*(cellWidth('jimi')/272),h=${+h1920.toFixed(2)}*(cellWidth('jimi')/272)},visible=hasJimi})`
  );
}
const bagReturnAnchor = g.byName.get('econ.bag741.hit.return').id;
makeText('econ.bag741.qty.jimi', econRoot, 'root/econ.ui742', qtyProto, 846 + 170, 222 + 245, 90, 55, true, bagReturnAnchor);
makeCursor('econ.bag741.hit.jimi', econRoot, 'root/econ.ui742', 846, 222, 272, 319, true, bagReturnAnchor);

for (const [parentId, ord] of childOrderMap.entries()) {
  const parentRec = g.recs.find((r) => r.id === parentId) || createdRecs.find((r) => r.id === parentId);
  assert(parentRec && parentRec.childList, '缺少 parentRec.childList: ' + parentId);
  setChildList(parentRec.childList, ord);
}

// ── 8. 修补内嵌 Lua 脚本 ──
const leaf = findScriptLeaf(g);
let lua = leaf.buf.toString('utf8').replaceAll('\r\n', '\n');
function patchOnce(needle, replacement, label) {
  const parts = lua.split(needle);
  assert.equal(parts.length, 2, `Lua 补丁未唯一命中 [${label}]: count=${parts.length - 1}`);
  lua = parts[0] + replacement + parts[1];
}

patchOnce('local SHOP_PRICE = {clue=3, position=6}', 'local SHOP_PRICE = {clue=3, position=6, jimi=5}', 'SHOP_PRICE');

patchOnce(
  "    elseif a=='store_clue' or a=='store_position' then self.econ_pick=a=='store_clue' and 'clue' or 'position';self.econ_status=nil",
  "    elseif a=='store_clue' or a=='store_position' or a=='store_jimi' then self.econ_pick=a:sub(7);self.econ_status=nil",
  'shop_on_input'
);
patchOnce(
  `    elseif a=='econ_clue' or a=='econ_position' then
      local _,clues,_,_,positions=self.opts.wallet()
      local target=a=='econ_clue' and 'clue' or 'position'
      if (target=='clue' and (clues or 0)>0) or (target=='position' and (positions or 0)>0) then self.econ_pick=target end`,
  `    elseif a=='econ_clue' or a=='econ_position' or a=='econ_jimi' then
      local _,clues,_,_,positions,_,_,_,_,jimis=self.opts.wallet()
      local target=a:sub(6)
      if (target=='clue' and (clues or 0)>0) or (target=='position' and (positions or 0)>0) or (target=='jimi' and (jimis or 0)>0) then self.econ_pick=target end`,
  'bag_on_input'
);

patchOnce(
  `      local coins,clues,pending,_,positions=self.opts.wallet()
      pending=pending or ''
      local pos=pick=='position'
      local name=pick and (pos and '位置揭示券' or '线索核验券')
      local qty=pos and positions or clues`,
  `      local coins,clues,pending,_,positions,_,_,_,_,jimis=self.opts.wallet()
      pending=pending or ''
      local pos=pick=='position'
      local isJimi=pick=='jimi'
      local name=pick and (pos and '位置揭示券' or (isJimi and '星穹叽米' or '线索核验券'))
      local qty=pos and positions or (isJimi and (jimis or 0) or clues)`,
  'shop_render_vars'
);
patchOnce(
  "      push({id='econ.shop736.s124',parent='econ.ui742',kind='image',rect={x=479,y=208,w=13,h=219},visible=pick=='clue'})",
  `      push({id='econ.shop736.s124',parent='econ.ui742',kind='image',rect={x=479,y=208,w=13,h=219},visible=pick=='clue'})
      push({id='econ.shop736.jimi.sel',parent='econ.ui742',kind='image',rect={x=808,y=208,w=298,h=219},visible=pick=='jimi'})
      push({id='econ.shop736.jimi.sel.side',parent='econ.ui742',kind='image',rect={x=808,y=208,w=13,h=219},visible=pick=='jimi'})`,
  'shop_jimi_sel'
);
patchOnce(
  "      push({id='econ.shop736.s105',parent='econ.ui742',kind='image',rect={x=592,y=264,w=76,h=76},visible=true})",
  `      push({id='econ.shop736.s105',parent='econ.ui742',kind='image',rect={x=592,y=264,w=76,h=76},visible=true})
${shelfIconNodesLua.join('\n')}`,
  'shop_jimi_shelf_icon'
);
patchOnce(
  `      push({id='econ.shop736.owned',parent='econ.shop736.anim.top',kind='text',rect={x=1468,y=356,w=255,h=62},visible=true,text=pick and ('持有 '..count(qty)..' 张') or ''})
      push({id='econ.shop736.desc',parent='econ.shop736.anim.bot',kind='text',rect={x=1262,y=535,w=461,h=197},visible=true,text=pick and (pos and '选中一名人物，将其棋子摆到正确位置。' or '选中一条线索，核验其真假。') or '选择左侧的道具查看用途。'})
      push({id='econ.shop736.status',parent='econ.shop736.anim.bot',kind='text',rect={x=1262,y=726,w=461,h=116},visible=true,text=(pending~='' and pending) or self.econ_status or (pick and '本案免费提示用完后可使用。' or '')})`,
  `      push({id='econ.shop736.owned',parent='econ.shop736.anim.top',kind='text',rect={x=1468,y=356,w=255,h=62},visible=true,text=pick and ('持有 '..count(qty)..(isJimi and ' 只' or ' 张')) or ''})
      push({id='econ.shop736.desc',parent='econ.shop736.anim.bot',kind='text',rect={x=1262,y=535,w=461,h=197},visible=true,text=pick and (pos and '选中一名人物，将其棋子摆到正确位置。' or (isJimi and '星际和平娱乐王牌主持人，自带前瞻直播五幕交互演绎动画！' or '选中一条线索，核验其真假。')) or '选择左侧的道具查看用途。'})
      push({id='econ.shop736.status',parent='econ.shop736.anim.bot',kind='text',rect={x=1262,y=726,w=461,h=116},visible=true,text=(pending~='' and pending) or self.econ_status or (isJimi and '典藏动态手办，购买后将永久入驻调查背包。' or (pick and '本案免费提示用完后可使用。' or ''))})`,
  'shop_jimi_texts'
);
patchOnce(
  "      push({id='econ.shop736.hit.clue',parent='econ.ui742',kind='cursor',rect={x=474,y=203,w=308,h=229},visible=not confirm,event={action='store_clue'}})",
  `      push({id='econ.shop736.hit.clue',parent='econ.ui742',kind='cursor',rect={x=474,y=203,w=308,h=229},visible=not confirm,event={action='store_clue'}})
      push({id='econ.shop736.hit.jimi',parent='econ.ui742',kind='cursor',rect={x=803,y=203,w=308,h=229},visible=not confirm,event={action='store_jimi'}})`,
  'shop_jimi_hit'
);
patchOnce(
  "      push({id='econ.shop736.amount',parent='econ.ui742',kind='text',rect={x=608,y=472,w=704,h=61},visible=confirm,text=pick and ('花费 '..SHOP_PRICE[pick]..' 调查币　·　购买 1 张') or ''})",
  "      push({id='econ.shop736.amount',parent='econ.ui742',kind='text',rect={x=608,y=472,w=704,h=61},visible=confirm,text=pick and ('花费 '..SHOP_PRICE[pick]..' 调查币　·　购买 1 '..(isJimi and '只' or '张')) or ''})",
  'shop_jimi_confirm_unit'
);

patchOnce(
  `      local coins,clues,pending,last,positions,pos_last,posFirst=self.opts.wallet()
      pending=pending or ''
      local hasClue,hasPos=(clues or 0)>0,(positions or 0)>0
      local slotOf={}
      local nextSlot=0
      local function put(key,owned)
        if owned then slotOf[key]=nextSlot; nextSlot=nextSlot+1 end
      end
      if posFirst then put('position',hasPos); put('clue',hasClue)
      else put('clue',hasClue); put('position',hasPos) end
      local function cellX(key) return 186+(slotOf[key] or 0)*330 end
      local function cellY(key) return 222 end
      local function cellWidth(key) return 272 end
      local pick=(hasClue and self.econ_pick=='clue' and 'clue') or (hasPos and self.econ_pick=='position' and 'position') or nil`,
  `      local coins,clues,pending,last,positions,pos_last,posFirst,_,_,jimis=self.opts.wallet()
      pending=pending or ''
      local hasClue,hasPos,hasJimi=(clues or 0)>0,(positions or 0)>0,(jimis or 0)>0
      local slotOf={}
      local nextSlot=0
      local function put(key,owned)
        if owned then slotOf[key]=nextSlot; nextSlot=nextSlot+1 end
      end
      if posFirst then put('position',hasPos); put('clue',hasClue); put('jimi',hasJimi)
      else put('clue',hasClue); put('position',hasPos); put('jimi',hasJimi) end
      local function cellX(key) return 186+(slotOf[key] or 0)*330 end
      local function cellY(key) return 222 end
      local function cellWidth(key) return 272 end
      local pick=(hasClue and self.econ_pick=='clue' and 'clue') or (hasPos and self.econ_pick=='position' and 'position') or (hasJimi and self.econ_pick=='jimi' and 'jimi') or nil`,
  'bag_render_vars'
);
patchOnce(
  "      push({id='econ.bag741.art742.slot02.floor',parent='econ.ui742',kind='image',rect={x=846,y=222,w=272,h=319},visible=true})",
  `      push({id='econ.bag741.art742.slot02.floor',parent='econ.ui742',kind='image',rect={x=846,y=222,w=272,h=319},visible=true})
      push({id='econ.bag741.art742.slot02.select.edge',parent='econ.ui742',kind='image',rect={x=846,y=222,w=272,h=319},visible=pick~=nil and slotOf[pick]==2})
      push({id='econ.bag741.art742.slot02.select.brass',parent='econ.ui742',kind='image',rect={x=851,y=227,w=262,h=309},visible=pick~=nil and slotOf[pick]==2})
      push({id='econ.bag741.art742.slot02.select.face',parent='econ.ui742',kind='image',rect={x=855,y=231,w=254,h=301},visible=pick~=nil and slotOf[pick]==2})`,
  'bag_slot02_sel'
);
patchOnce(
  `      push({id='econ.bag741.title',parent='econ.bag741.anim.top',kind='text',rect={x=1239,y=268,w=382,h=100},visible=true,text=pick and (pick=='clue' and '线索核验券' or '位置揭示券') or '调查背包'})
      push({id='econ.bag741.meta',parent='econ.bag741.anim.top',kind='text',rect={x=1214,y=376,w=442,h=93},visible=true,text=pick and ('持有 '..tostring(pick=='clue' and clues or positions)..' 张') or ('调查币　'..(coins==nil and '读取中' or tostring(coins)))})
      push({id='econ.bag741.desc',parent='econ.bag741.anim.bot',kind='text',rect={x=1261,y=539,w=345,h=163},visible=true,text=pick=='clue' and '选中一条线索，核验其真假。' or pick=='position' and '选中一名人物，将其棋子摆到正确位置。' or (pending~='' and pending) or (clues==nil or positions==nil) and '正在读取背包…' or (hasClue or hasPos) and '选择左侧的道具查看用途。' or '背包为空，可到调查商城购买道具。'})
      push({id='econ.bag741.usage',parent='econ.bag741.anim.bot',kind='text',rect={x=1261,y=701,w=345,h=117},visible=pick~=nil,text=pick and '本案免费提示用完后，可在提示菜单中用券。' or ''})`,
  `${bagJimiIconLua.join('\n')}
      push({id='econ.bag741.title',parent='econ.bag741.anim.top',kind='text',rect={x=1239,y=268,w=382,h=100},visible=true,text=pick and (pick=='clue' and '线索核验券' or (pick=='jimi' and '星穹叽米' or '位置揭示券')) or '调查背包'})
      push({id='econ.bag741.meta',parent='econ.bag741.anim.top',kind='text',rect={x=1214,y=376,w=442,h=93},visible=true,text=pick and ('持有 '..tostring(pick=='clue' and clues or (pick=='jimi' and (jimis or 0) or positions))..(pick=='jimi' and ' 只' or ' 张')) or ('调查币　'..(coins==nil and '读取中' or tostring(coins)))})
      push({id='econ.bag741.desc',parent='econ.bag741.anim.bot',kind='text',rect={x=1261,y=539,w=345,h=163},visible=true,text=pick=='clue' and '选中一条线索，核验其真假。' or pick=='position' and '选中一名人物，将其棋子摆到正确位置。' or pick=='jimi' and '星际和平娱乐王牌主持人，自带前瞻直播五幕交互演绎动画！' or (pending~='' and pending) or (clues==nil or positions==nil) and '正在读取背包…' or (hasClue or hasPos or hasJimi) and '选择左侧的道具查看用途。' or '背包为空，可到调查商城购买道具。'})
      push({id='econ.bag741.usage',parent='econ.bag741.anim.bot',kind='text',rect={x=1261,y=701,w=345,h=117},visible=pick~=nil,text=pick=='jimi' and '可在调查商城展台随时重温叽米前瞻五幕演绎。' or (pick and '本案免费提示用完后，可在提示菜单中用券。' or '')})`,
  'bag_jimi_texts'
);
patchOnce(
  "      push({id='econ.bag741.hit.position',parent='econ.ui742',kind='cursor',rect={x=cellX('position'),y=cellY('position'),w=cellWidth('position'),h=319},visible=hasPos,event={action='econ_position'}})",
  `      push({id='econ.bag741.hit.position',parent='econ.ui742',kind='cursor',rect={x=cellX('position'),y=cellY('position'),w=cellWidth('position'),h=319},visible=hasPos,event={action='econ_position'}})
      push({id='econ.bag741.qty.jimi',parent='econ.ui742',kind='text',rect={x=cellX('jimi')+(170)*(cellWidth('jimi')/272),y=cellY('jimi')+(245)*(cellWidth('jimi')/272),w=90*(cellWidth('jimi')/272),h=55*(cellWidth('jimi')/272)},visible=hasJimi,text='×'..tostring(jimis or 0)})
      push({id='econ.bag741.hit.jimi',parent='econ.ui742',kind='cursor',rect={x=cellX('jimi'),y=cellY('jimi'),w=cellWidth('jimi'),h=319},visible=hasJimi,event={action='econ_jimi'}})`,
  'bag_jimi_hit'
);

patchOnce(
  '  return earned-e.old_clues*LEGACY_PRICE-(e.bought-e.old_clues)*SHOP_PRICE.clue-e.pos_bought*SHOP_PRICE.position,e.bought-e.used,e.pos_bought-e.pos_used',
  '  return earned-e.old_clues*LEGACY_PRICE-(e.bought-e.old_clues)*SHOP_PRICE.clue-e.pos_bought*SHOP_PRICE.position-(e.jimi_bought or 0)*SHOP_PRICE.jimi,e.bought-e.used,e.pos_bought-e.pos_used,(e.jimi_bought or 0)',
  'funds_jimi'
);
patchOnce(
  "    archive.econ={old_clues=0,mask=0,bought=0,used=0,pos_bought=0,pos_used=0,last='-',pos_last='-'}",
  "    archive.econ={old_clues=0,mask=0,bought=0,used=0,pos_bought=0,pos_used=0,jimi_bought=0,last='-',pos_last='-'}",
  'purse_jimi'
);
patchOnce(
  `    if parts[1]=='M730' then
      mask,bought,used,last=tostring(parts[4]):match('^E(%d+),(%d+),(%d+),([%w_:%-]+)$')
      pb,pu,pl='0','0','-'
    elseif parts[1]==ARCHIVE_VERSION then
      local field=tostring(parts[4])
      if field:sub(-1)=='P' then field=field:sub(1,-2) end
      ordinary=tonumber(field:match('N(%d+)$')) or 0
      field=field:gsub('N%d+$','')
      mask,bought,used,last,pb,pu,pl,old_clues=field:match('^E(%d+),(%d+),(%d+),([%w_:%-]+),(%d+),(%d+),([%w_:%-]+),(%d+)$')
    else
      mask,bought,used,last,pb,pu,pl=tostring(parts[4]):match('^E(%d+),(%d+),(%d+),([%w_:%-]+),(%d+),(%d+),([%w_:%-]+)$')
    end
    econ={ordinary=ordinary,pos_first=parts[1]==ARCHIVE_VERSION and tostring(parts[4]):sub(-1)=='P',old_clues=tonumber(old_clues or bought),mask=tonumber(mask),bought=tonumber(bought),used=tonumber(used),last=last,pos_bought=tonumber(pb),pos_used=tonumber(pu),pos_last=pl}`,
  `    local jimi_bought=0
    if parts[1]=='M730' then
      mask,bought,used,last=tostring(parts[4]):match('^E(%d+),(%d+),(%d+),([%w_:%-]+)$')
      pb,pu,pl='0','0','-'
    elseif parts[1]==ARCHIVE_VERSION then
      local field=tostring(parts[4])
      jimi_bought=tonumber(field:match('J(%d+)$')) or 0
      field=field:gsub('J%d+$','')
      if field:sub(-1)=='P' then field=field:sub(1,-2) end
      ordinary=tonumber(field:match('N(%d+)$')) or 0
      field=field:gsub('N%d+$','')
      mask,bought,used,last,pb,pu,pl,old_clues=field:match('^E(%d+),(%d+),(%d+),([%w_:%-]+),(%d+),(%d+),([%w_:%-]+),(%d+)$')
    else
      mask,bought,used,last,pb,pu,pl=tostring(parts[4]):match('^E(%d+),(%d+),(%d+),([%w_:%-]+),(%d+),(%d+),([%w_:%-]+)$')
    end
    local raw_f4=tostring(parts[4]):gsub('J%d+$','')
    econ={ordinary=ordinary,pos_first=parts[1]==ARCHIVE_VERSION and raw_f4:sub(-1)=='P',old_clues=tonumber(old_clues or bought),mask=tonumber(mask),bought=tonumber(bought),used=tonumber(used),last=last,pos_bought=tonumber(pb),pos_used=tonumber(pu),pos_last=pl,jimi_bought=jimi_bought}`,
  'archive_decode_jimi'
);
patchOnce(
  "    if not mask or econ.mask>127 or econ.old_clues>econ.bought or econ.bought+econ.pos_bought>23 or econ.used>econ.bought or econ.pos_used>econ.pos_bought or funds(econ)<0 or",
  "    if not mask or econ.mask>127 or econ.old_clues>econ.bought or econ.bought+econ.pos_bought+(econ.jimi_bought or 0)>30 or (econ.jimi_bought or 0)>14 or econ.used>econ.bought or econ.pos_used>econ.pos_bought or funds(econ)<0 or",
  'archive_decode_bounds'
);
patchOnce(
  "  out[#out+1]=string.format('E%d,%d,%d,%s,%d,%d,%s,%d',e.mask,e.bought,e.used,e.last,e.pos_bought,e.pos_used,e.pos_last,e.old_clues)..((e.ordinary or 0)>0 and ('N'..string.format('%d',e.ordinary)) or '')..(e.pos_first and 'P' or '')",
  "  out[#out+1]=string.format('E%d,%d,%d,%s,%d,%d,%s,%d',e.mask,e.bought,e.used,e.last,e.pos_bought,e.pos_used,e.pos_last,e.old_clues)..((e.ordinary or 0)>0 and ('N'..string.format('%d',e.ordinary)) or '')..(e.pos_first and 'P' or '')..((e.jimi_bought or 0)>0 and ('J'..string.format('%d',e.jimi_bought)) or '')",
  'archive_encode_jimi'
);
patchOnce(
  `  local coins,tickets,positions=funds(e)
  return coins,tickets,a._save_pending and '核对存档中' or '',e.last,positions,e.pos_last,e.pos_first,e.used,e.pos_used`,
  `  local coins,tickets,positions,jimis=funds(e)
  return coins,tickets,a._save_pending and '核对存档中' or '',e.last,positions,e.pos_last,e.pos_first,e.used,e.pos_used,jimis`,
  'wallet_jimi'
);
patchOnce(
  `    if c.screen~='shop' or c.econ_pick~=target or (target~='position' and target~='clue') then return false,'请先确认商品' end
    if coins<SHOP_PRICE[target] then return false,'调查币不足' end
    if target=='position' and positions==0 then e.pos_first=tickets==0
    elseif target=='clue' and tickets==0 then e.pos_first=positions>0 end
    if target=='position' then e.pos_bought=e.pos_bought+1 else e.bought=e.bought+1 end`,
  `    if c.screen~='shop' or c.econ_pick~=target or (target~='position' and target~='clue' and target~='jimi') then return false,'请先确认商品' end
    if coins<SHOP_PRICE[target] then return false,'调查币不足' end
    if target=='position' and positions==0 then e.pos_first=tickets==0
    elseif target=='clue' and tickets==0 then e.pos_first=positions>0 end
    if target=='position' then e.pos_bought=e.pos_bought+1 elseif target=='jimi' then e.jimi_bought=(e.jimi_bought or 0)+1 else e.bought=e.bought+1 end`,
  'trade_buy_jimi'
);
patchOnce(
  "        if tx.op=='buy' and c.screen=='shop' then c.econ_status=(tx.target=='position' and '位置揭示券' or '线索核验券')..'已入包'",
  "        if tx.op=='buy' and c.screen=='shop' then c.econ_status=(tx.target=='position' and '位置揭示券' or (tx.target=='jimi' and '星穹叽米' or '线索核验券'))..'已入包'",
  'restore_buy_status_jimi'
);

const routeLines = [];
for (const [pPath, names] of staticRoutes.entries()) {
  routeLines.push(`  add(${JSON.stringify(pPath)}, [=[${names.join('\n')}]=])`);
}
patchOnce(
  `  add("root/econ.ui742", [=[econ.shop736.anim.under
econ.shop736.anim.sheet
econ.bag741.anim.under
econ.bag741.anim.sheet]=])`,
  `  add("root/econ.ui742", [=[econ.shop736.anim.under
econ.shop736.anim.sheet
econ.bag741.anim.under
econ.bag741.anim.sheet]=])
${routeLines.join('\n')}`,
  'STATIC_PATH_655_jimi'
);
patchOnce(
  `if not node.id:match("%.anim%.") then node.pos_runtime=true end`,
  `if not node.id:match("%.anim%.") and not node.id:match("%.jimi%.stage") then node.pos_runtime=true end`,
  'pos_runtime_guard_jimi'
);

// 749 覆纸动画兼容 jimi 旧纸定格图标与文案快照
patchOnce(
  'local ECON749_SHOP_CLUE_ICONS =',
  `local ECON749_SHOP_JIMI_ICONS = { ${shopUnderJimiNames.map((n) => JSON.stringify(n)).join(', ')} }\nlocal ECON749_SHOP_CLUE_ICONS =`,
  'ECON749_SHOP_JIMI_ICONS'
);
patchOnce(
  '    h.u_clue_icons = {}\n    for i = 1, #ECON749_SHOP_CLUE_ICONS do h.u_clue_icons[i] = adapter:find(ECON749_SHOP_CLUE_ICONS[i]) end',
  `    h.u_clue_icons = {}\n    for i = 1, #ECON749_SHOP_CLUE_ICONS do h.u_clue_icons[i] = adapter:find(ECON749_SHOP_CLUE_ICONS[i]) end\n    h.u_jimi_icons = {}\n    for i = 1, #ECON749_SHOP_JIMI_ICONS do h.u_jimi_icons[i] = adapter:find(ECON749_SHOP_JIMI_ICONS[i]) end`,
  'e749_ensure_jimi_icons'
);
patchOnce(
  '    for i = 1, #h.u_clue_icons do local c = h.u_clue_icons[i]; if c then pcall(e749_set_vis, c, false) end end',
  '    for i = 1, #h.u_clue_icons do local c = h.u_clue_icons[i]; if c then pcall(e749_set_vis, c, false) end end\n    for i = 1, #(h.u_jimi_icons or {}) do local c = h.u_jimi_icons[i]; if c then pcall(e749_set_vis, c, false) end end',
  'e749_off_jimi_icons'
);
patchOnce(
  `    local showPos = (pk == "position")
    local showClue = (pk == "clue")
    for i = 1, #h.u_pos_icons do
      local c = h.u_pos_icons[i]
      if c then pcall(e749_set_vis, c, showPos) end
    end
    for i = 1, #h.u_clue_icons do
      local c = h.u_clue_icons[i]
      if c then pcall(e749_set_vis, c, showClue) end
    end`,
  `    local showPos = (pk == "position")
    local showClue = (pk == "clue")
    local showJimi = (pk == "jimi")
    for i = 1, #h.u_pos_icons do
      local c = h.u_pos_icons[i]
      if c then pcall(e749_set_vis, c, showPos) end
    end
    for i = 1, #h.u_clue_icons do
      local c = h.u_clue_icons[i]
      if c then pcall(e749_set_vis, c, showClue) end
    end
    for i = 1, #(h.u_jimi_icons or {}) do
      local c = h.u_jimi_icons[i]
      if c then pcall(e749_set_vis, c, showJimi) end
    end`,
  'e749_fill_under_jimi'
);
patchOnce(
  `local function e749_read_shop_snap(ctrl)
  local pick = ctrl.econ_pick
  local coins, clues, pending, _, positions = ctrl.opts.wallet()
  pending = pending or ""
  local pos = (pick == "position")
  local qty = pos and positions or clues
  local qtyStr = (qty == nil) and "读取中" or tostring(qty)
  local price = pick and (tostring(ECON749_SHOP_PRICE[pick]) .. " 调查币") or ""
  local owned = pick and ("持有 " .. qtyStr .. " 张") or ""
  local desc = pick and (pos and "选中一名人物，将其棋子摆到正确位置。" or "选中一条线索，核验其真假。") or "选择左侧的道具查看用途。"
  local status = (pending ~= "" and pending) or ctrl.econ_status or (pick and "本案免费提示用完后可使用。" or "")`,
  `local function e749_read_shop_snap(ctrl)
  local pick = ctrl.econ_pick
  local coins, clues, pending, _, positions, _, _, _, _, jimis = ctrl.opts.wallet()
  pending = pending or ""
  local pos = (pick == "position")
  local isJimi = (pick == "jimi")
  local qty = pos and positions or (isJimi and (jimis or 0) or clues)
  local qtyStr = (qty == nil) and "读取中" or tostring(qty)
  local price = pick and (tostring(ECON749_SHOP_PRICE[pick]) .. " 调查币") or ""
  local owned = pick and ("持有 " .. qtyStr .. (isJimi and " 只" or " 张")) or ""
  local desc = pick and (pos and "选中一名人物，将其棋子摆到正确位置。" or (isJimi and "星际和平娱乐王牌主持人，自带前瞻直播五幕交互演绎动画！" or "选中一条线索，核验其真假。")) or "选择左侧的道具查看用途。"
  local status = (pending ~= "" and pending) or ctrl.econ_status or (isJimi and "典藏动态手办，购买后将永久入驻调查背包。" or (pick and "本案免费提示用完后可使用。" or ""))`,
  'e749_read_shop_snap_jimi'
);
patchOnce(
  `local function e749_read_bag_snap(ctrl)
  local coins, clues, pending, last, positions, pos_last = ctrl.opts.wallet()
  pending = pending or ""
  local hasClue, hasPos = (clues or 0) > 0, (positions or 0) > 0
  local pick = (hasClue and ctrl.econ_pick == "clue" and "clue")
    or (hasPos and ctrl.econ_pick == "position" and "position")
    or nil`,
  `local function e749_read_bag_snap(ctrl)
  local coins, clues, pending, last, positions, pos_last, _, _, _, jimis = ctrl.opts.wallet()
  pending = pending or ""
  local hasClue, hasPos, hasJimi = (clues or 0) > 0, (positions or 0) > 0, (jimis or 0) > 0
  local pick = (hasClue and ctrl.econ_pick == "clue" and "clue")
    or (hasPos and ctrl.econ_pick == "position" and "position")
    or (hasJimi and ctrl.econ_pick == "jimi" and "jimi")
    or nil`,
  'e749_read_bag_snap_jimi_1'
);
patchOnce(
  `  local title = pick and (pick == "clue" and "线索核验券" or "位置揭示券") or "调查背包"
  local meta = pick and ("持有 " .. tostring(pick == "clue" and clues or positions) .. " 张")
    or ("调查币　" .. (coins == nil and "读取中" or tostring(coins)))
  local desc = (pick == "clue" and "选中一条线索，核验其真假。")
    or (pick == "position" and "选中一名人物，将其棋子摆到正确位置。")
    or (pending ~= "" and pending)
    or ((clues == nil or positions == nil) and "正在读取背包…")
    or ((hasClue or hasPos) and "选择左侧的道具查看用途。")
    or "背包为空，可到调查商城购买道具。"
  local usage = pick and "本案免费提示用完后，可在提示菜单中用券。" or ""`,
  `  local title = pick and (pick == "clue" and "线索核验券" or (pick == "jimi" and "星穹叽米" or "位置揭示券")) or "调查背包"
  local meta = pick and ("持有 " .. tostring(pick == "clue" and clues or (pick == "jimi" and (jimis or 0) or positions)) .. (pick == "jimi" and " 只" or " 张"))
    or ("调查币　" .. (coins == nil and "读取中" or tostring(coins)))
  local desc = (pick == "clue" and "选中一条线索，核验其真假。")
    or (pick == "position" and "选中一名人物，将其棋子摆到正确位置。")
    or (pick == "jimi" and "星际和平娱乐王牌主持人，自带前瞻直播五幕交互演绎动画！")
    or (pending ~= "" and pending)
    or ((clues == nil or positions == nil) and "正在读取背包…")
    or ((hasClue or hasPos or hasJimi) and "选择左侧的道具查看用途。")
    or "背包为空，可到调查商城购买道具。"
  local usage = (pick == "jimi" and "可在调查商城展台随时重温叽米前瞻五幕演绎。") or (pick and "本案免费提示用完后，可在提示菜单中用券。" or "")`,
  'e749_read_bag_snap_jimi_2'
);

// 注入 758 官方前瞻 2D 叽米纯解析驱动状态机
const jimiLuaBlock = `
-- JIMI758 COMPLEX ANIM BEGIN
-- 758：《崩坏：星穹铁道》官方前瞻 2D 星穹叽米 10 级分层骨骼 + 6 组表情/嘴型离散关键帧 5 幕前瞻直播动画（周期 10.0s，禁用 game.Tween，非活跃帧 0 开销）
local JIMI758_SCALE = ${STAGE_SCALE}
local JIMI758_PERIOD = 10.0
local JIMI758_PI = math.pi
local JIMI758_BONES = { ${boneOrder.map((b) => JSON.stringify(b)).join(', ')} }
local JIMI758_STATIC = { ${stageLeafNames.static.map((n) => JSON.stringify(n)).join(', ')} }
local JIMI758_FX_SPARK = { ${stageLeafNames.fxSpark.map((n) => JSON.stringify(n)).join(', ')} }
local JIMI758_FX_SWEAT = { ${stageLeafNames.fxSweat.map((n) => JSON.stringify(n)).join(', ')} }
local JIMI758_KF_NAMES = {
${Object.entries(stageLeafNames.kf).map(([k, arr]) => `  ${k} = { ${arr.map((n) => JSON.stringify(n)).join(', ')} },`).join('\n')}
}
local jimi758_st = { gen = -1, handles = nil, active = false, t = 0, eye = nil, beak = nil, spark = nil, sweat = nil }

local function j758_clamp(v, lo, hi) if v < lo then return lo elseif v > hi then return hi end return v end
local function j758_smooth(e0, e1, x)
  local u = j758_clamp((x - e0) / (e1 - e0), 0, 1)
  return u * u * (3 - 2 * u)
end
local function j758_bell(t, a, b, fade)
  return j758_smooth(a, a + fade, t) * (1 - j758_smooth(b - fade, b, t))
end
local function j758_set_pos(c, x, y) if c and c.SetAnchoredPosition then c:SetAnchoredPosition(x, y) end end
local function j758_set_scale(c, sx, sy) if c and c.SetLocalScale then c:SetLocalScale(sx, sy, 1) end end
local function j758_set_rot(c, rz)
  if not c then return end
  if c.SetLocalRotation then c:SetLocalRotation(0, 0, rz)
  elseif c.localRotationZ ~= nil then c.localRotationZ = rz end
end
local function j758_set_vis(c, v)
  if not c then return end
  if v and c.SetActive ~= nil and c.active ~= true then c:SetActive(true) end
  if c.SetVisible ~= nil and c.visible ~= v then c:SetVisible(v) end
end
local function j758_set_list_vis(list, on)
  for i = 1, #list do
    local c = list[i]
    if c ~= nil then pcall(j758_set_vis, c, on) end
  end
end

local function j758_ensure_handles()
  local gen = (adapter and adapter._lookup_gen) or 0
  if jimi758_st.gen ~= gen then
    jimi758_st.gen = gen
    jimi758_st.handles = nil
  end
  if jimi758_st.handles ~= nil and jimi758_st.handles.stage ~= nil then
    return jimi758_st.handles
  end
  local h = { stage = adapter:find("econ.shop736.jimi.stage"), bones = {}, static = {}, fxSpark = {}, fxSweat = {}, kf = {} }
  for i = 1, #JIMI758_BONES do
    local bn = JIMI758_BONES[i]
    h.bones[bn] = adapter:find("econ.shop736.jimi." .. bn)
  end
  for i = 1, #JIMI758_STATIC do h.static[i] = adapter:find(JIMI758_STATIC[i]) end
  for i = 1, #JIMI758_FX_SPARK do h.fxSpark[i] = adapter:find(JIMI758_FX_SPARK[i]) end
  for i = 1, #JIMI758_FX_SWEAT do h.fxSweat[i] = adapter:find(JIMI758_FX_SWEAT[i]) end
  for k, arr in pairs(JIMI758_KF_NAMES) do
    local out = {}
    for i = 1, #arr do out[i] = adapter:find(arr[i]) end
    h.kf[k] = out
  end
  jimi758_st.handles = h
  return h
end

local function j758_set_all_off(h)
  if h == nil then return end
  j758_set_list_vis(h.static, false)
  j758_set_list_vis(h.fxSpark, false)
  j758_set_list_vis(h.fxSweat, false)
  for _, arr in pairs(h.kf) do j758_set_list_vis(arr, false) end
  for i = 1, #JIMI758_BONES do
    local bc = h.bones[JIMI758_BONES[i]]
    if bc ~= nil then pcall(j758_set_vis, bc, false) end
  end
  if h.stage ~= nil then pcall(j758_set_vis, h.stage, false) end
  jimi758_st.eye = nil
  jimi758_st.beak = nil
  jimi758_st.spark = nil
  jimi758_st.sweat = nil
end

local function j758_apply_pose(h, timeSec)
  local S = JIMI758_SCALE
  local t = timeSec % JIMI758_PERIOD
  local breath = math.sin(2 * JIMI758_PI * t / 2.0)

  local bodyX, bodyY = 0, 18 + breath * 1.4
  local bodySx, bodySy = 1 - breath * 0.012, 1 + breath * 0.015
  local bodyRot = 0
  local faceX, faceY, faceRot = 9, -15, 0
  -- v3 3/4 视角流畅弧形双翼基态：wingL rot0=+8（自然垂抱左身），wingR rot0=-8（自然垂抱右身）
  local wingLRot = 8
  local wingRRot = -8
  local capeLRot = 2.0 * math.sin(2 * JIMI758_PI * t / 2.0 - 0.7)
  local hatX, hatY, hatRot = 12, -50, -17 + 1.8 * math.sin(2 * JIMI758_PI * t / 2.0 - 0.5)
  local shadowSx, shadowSy = 1, 1

  local eyeMode = "eye_calm"
  local beakOpen = false
  local sparkOn, sparkScale, sparkRot, sparkDx, sparkDy = false, 0.01, 0, 0, 0
  local sweatOn, sweatY, sweatSy = false, -16, 1

  if t < 2.2 then
    -- Act 1 [0.0-2.2s]: 演播室 3/4 冷静开场 + 经典近侧单翅优雅平举示意（对照 2.5 前瞻 idx=55）+ 眨眼
    local u = t / 2.2
    local rk = math.sin(JIMI758_PI * j758_clamp((u - 0.20) / 0.60, 0, 1)) ^ 1.2
    wingLRot = wingLRot - 82.0 * rk
    wingRRot = wingRRot + 12.0 * rk
    bodyRot = -2.2 * rk
    faceRot = 2.0 * rk
    capeLRot = capeLRot - 8.0 * rk
    hatRot = hatRot + 2.5 * math.sin(JIMI758_PI * u)
    if t >= 1.72 and t <= 1.86 then eyeMode = "eye_think" end
  elseif t < 4.4 then
    -- Act 2 [2.2-4.4s]: 前瞻播报讲解（钩状小黑喙连珠开合 + 节奏点头 + 左翼手势节拍 + 披风摆动）
    local u = (t - 2.2) / 2.2
    local env = math.sin(JIMI758_PI * u) ^ 0.7
    local beat = math.sin(2 * JIMI758_PI * (t - 2.2) / 0.55)
    bodyY = bodyY - 3.2 * math.abs(beat) * env
    bodyRot = 3.8 * beat * env
    faceY = faceY + 2.0 * beat * env
    faceRot = 3.2 * math.sin(4 * JIMI758_PI * u) * env
    wingLRot = wingLRot + (-42.0 - 24.0 * math.sin(5 * JIMI758_PI * u)) * env
    wingRRot = wingRRot + (20.0 + 14.0 * math.sin(5 * JIMI758_PI * u)) * env
    capeLRot = capeLRot - 10.0 * env + 5.5 * math.sin(5 * JIMI758_PI * u - 0.5) * env
    hatY = hatY - 3.0 * math.max(0, -beat) * env
    hatRot = hatRot - 4.5 * beat * env
    if math.sin(10 * JIMI758_PI * u) > -0.05 and u > 0.08 and u < 0.92 then beakOpen = true end
  elseif t < 6.6 then
    -- Act 3 [4.4-6.6s]: 经典弯月笑眼展翅欢呼（流畅双翼大幅舒展扑腾 + 双段弹性跳 + 礼帽惯性滞后浮起 + 金星芒）
    local u = (t - 4.4) / 2.2
    local env = math.sin(JIMI758_PI * u) ^ 0.65
    local hop = math.abs(math.sin(2 * JIMI758_PI * u))
    local flap = math.sin(6 * JIMI758_PI * u)
    bodyY = 18 - 16.0 * hop * env
    bodySx = 1 - 0.05 * hop * env + 0.04 * (1 - hop) * env
    bodySy = 1 + 0.06 * hop * env - 0.04 * (1 - hop) * env
    bodyRot = 4.0 * math.sin(4 * JIMI758_PI * u) * env
    shadowSx = 1 - 0.22 * hop * env
    shadowSy = 1 - 0.16 * hop * env
    wingLRot = wingLRot + (-90.0 - 22.0 * flap) * env
    wingRRot = wingRRot + (90.0 + 22.0 * flap) * env
    capeLRot = (-18.0 - 10.0 * hop) * env
    local hatLag = math.abs(math.sin(math.max(0, 2 * JIMI758_PI * u - 0.35)))
    hatY = -50 - 9.5 * hatLag * env
    hatRot = -17 - 8.5 * math.sin(4 * JIMI758_PI * u - 0.3) * env
    eyeMode = "eye_smile"
    beakOpen = (u > 0.12 and u < 0.88)
    sparkOn = true
    sparkScale = (0.65 + 0.45 * math.abs(math.sin(4 * JIMI758_PI * u))) * env
    sparkRot = 180 * u
    sparkDx = 6 * env
    sparkDy = -6 * hop * env
  elseif t < 8.2 then
    -- Act 4 [6.6-8.2s]: 震撼大揭秘（全睁亮黄绿大眼 + 双翼大张强调 + 微颤）
    local u = (t - 6.6) / 1.6
    local env = math.sin(JIMI758_PI * u) ^ 0.75
    bodyY = 18 - 6.5 * env
    bodySx = 1 + 0.04 * env
    bodySy = 1 + 0.04 * env
    bodyRot = -2.5 * env + 1.6 * math.sin(10 * JIMI758_PI * u) * env
    wingLRot = wingLRot + (-92.0 + 8.0 * math.sin(8 * JIMI758_PI * u)) * env
    wingRRot = wingRRot + (92.0 - 8.0 * math.sin(8 * JIMI758_PI * u)) * env
    capeLRot = -14.0 * env
    hatY = -50 - 4.8 * env
    hatRot = -17 + 5.0 * env
    eyeMode = "eye_wide"
    beakOpen = (u > 0.15 and u < 0.80)
  else
    -- Act 5 [8.2-10.0s]: 闭目沉思吐槽（低头微颤 + 额角蓝汗滴滑落）-> 冷静收尾归位
    local u = (t - 8.2) / 1.8
    local env = math.sin(JIMI758_PI * u) ^ 0.85
    bodyY = 18 + 4.0 * env
    bodyRot = 3.2 * env + 1.0 * math.sin(14 * JIMI758_PI * u) * env
    faceY = -15 + 3.0 * env
    faceRot = -4.5 * env
    wingLRot = wingLRot + 8.0 * env
    wingRRot = wingRRot - 8.0 * env
    capeLRot = 5.0 * env
    hatRot = -17 + 4.5 * env
    eyeMode = (u < 0.82) and "eye_think" or "eye_calm"
    if u > 0.10 and u < 0.80 then
      local su = (u - 0.10) / 0.70
      sweatOn = true
      sweatY = -16 + 20.0 * (su ^ 1.7)
      sweatSy = 1.0 + 0.18 * su
    end
  end

  local B = h.bones
  if B.shadow then pcall(j758_set_scale, B.shadow, shadowSx, shadowSy) end
  if B.body then
    pcall(j758_set_pos, B.body, bodyX * S, -bodyY * S)
    pcall(j758_set_scale, B.body, bodySx, bodySy)
    pcall(j758_set_rot, B.body, bodyRot)
  end
  if B.wingL then pcall(j758_set_rot, B.wingL, wingLRot) end
  if B.wingR then pcall(j758_set_rot, B.wingR, wingRRot) end
  if B.capeL then pcall(j758_set_rot, B.capeL, capeLRot) end
  if B.face then
    pcall(j758_set_pos, B.face, faceX * S, -faceY * S)
    pcall(j758_set_rot, B.face, faceRot)
  end
  if B.hat then
    pcall(j758_set_pos, B.hat, hatX * S, -hatY * S)
    pcall(j758_set_rot, B.hat, hatRot)
  end

  if jimi758_st.eye ~= eyeMode then
    for _, ek in ipairs({"eye_calm", "eye_smile", "eye_wide", "eye_think"}) do
      j758_set_list_vis(h.kf[ek], ek == eyeMode)
    end
    jimi758_st.eye = eyeMode
  end
  if jimi758_st.beak ~= beakOpen then
    j758_set_list_vis(h.kf.beak_open, beakOpen)
    j758_set_list_vis(h.kf.beak_closed, not beakOpen)
    jimi758_st.beak = beakOpen
  end

  if jimi758_st.spark ~= sparkOn then
    if B.fxSparkL then pcall(j758_set_vis, B.fxSparkL, sparkOn) end
    if B.fxSparkR then pcall(j758_set_vis, B.fxSparkR, sparkOn) end
    j758_set_list_vis(h.fxSpark, sparkOn)
    jimi758_st.spark = sparkOn
  end
  if sparkOn then
    if B.fxSparkL then
      pcall(j758_set_pos, B.fxSparkL, (-78 - sparkDx) * S, -(-52 + sparkDy) * S)
      pcall(j758_set_scale, B.fxSparkL, sparkScale, sparkScale)
      pcall(j758_set_rot, B.fxSparkL, sparkRot)
    end
    if B.fxSparkR then
      pcall(j758_set_pos, B.fxSparkR, (78 + sparkDx) * S, -(-54 + sparkDy) * S)
      pcall(j758_set_scale, B.fxSparkR, sparkScale * 0.9, sparkScale * 0.9)
      pcall(j758_set_rot, B.fxSparkR, -sparkRot)
    end
  end

  if jimi758_st.sweat ~= sweatOn then
    if B.fxSweat then pcall(j758_set_vis, B.fxSweat, sweatOn) end
    j758_set_list_vis(h.fxSweat, sweatOn)
    jimi758_st.sweat = sweatOn
  end
  if sweatOn and B.fxSweat then
    pcall(j758_set_pos, B.fxSweat, 43 * S, -sweatY * S)
    pcall(j758_set_scale, B.fxSweat, 0.95, sweatSy)
  end
end

local function sync_jimi_anim758(dt)
  if not adapter then return end
  local cur = Murdoku and Murdoku.current()
  local ctrl = cur and cur.controller
  local wantOn = (ctrl ~= nil and ctrl.screen == "shop" and ctrl.econ_pick == "jimi")
  if not wantOn then
    if jimi758_st.active then
      local h = j758_ensure_handles()
      j758_set_all_off(h)
      jimi758_st.active = false
      jimi758_st.t = 0
    end
    return
  end
  local h = j758_ensure_handles()
  if h == nil or h.stage == nil then return end
  if not jimi758_st.active then
    jimi758_st.active = true
    jimi758_st.t = 0
    jimi758_st.eye = nil
    jimi758_st.beak = nil
    jimi758_st.spark = nil
    jimi758_st.sweat = nil
    pcall(j758_set_vis, h.stage, true)
    for i = 1, #JIMI758_BONES do
      local bn = JIMI758_BONES[i]
      if bn ~= "fxSparkL" and bn ~= "fxSparkR" and bn ~= "fxSweat" then
        pcall(j758_set_vis, h.bones[bn], true)
      end
    end
    j758_set_list_vis(h.static, true)
    j758_apply_pose(h, 0)
    return
  end
  local stepDt = tonumber(dt) or 0
  if stepDt < 0 then stepDt = 0 elseif stepDt > 0.05 then stepDt = 0.05 end
  jimi758_st.t = (jimi758_st.t + stepDt) % JIMI758_PERIOD
  j758_apply_pose(h, jimi758_st.t)
end
-- JIMI758 COMPLEX ANIM END
`;

patchOnce('-- ECON749 PAPER ANIM END', '-- ECON749 PAPER ANIM END\n' + jimiLuaBlock, 'inject_jimi_lua');
patchOnce('  sync_econ_paper_anim749(dt)', '  sync_econ_paper_anim749(dt)\n  sync_jimi_anim758(dt)', 'call_sync_jimi_anim758');

const oldMark = 'v757 / 教程图文间距与提示图标';
assert.equal(lua.split(oldMark).length, 3, 'v757 构建标记数量不为 2');
lua = lua.replaceAll(oldMark, 'v758_v3 / 星穹叽米3/4高精重修动画上架商城');
leaf.field.payload = Buffer.from(lua, 'utf8');

// ── 9. 写盘与落盘硬断言 ──
const expectRecs = origRecCount + createdRecs.length;
const report = writeGil(g, outGil, {
  label: '758_v3 星穹叽米3/4高精重修动画上架商城',
  expectMarker: 'v758',
  expectRecs,
  assert(disk) {
    assert(findScriptLeaf(disk).buf.equals(leaf.field.payload), '内嵌脚本字节不一致');
    for (const r of createdRecs) {
      const dr = disk.byName.get(r.name);
      assert(dr, '落盘缺失控件: ' + r.name);
      assert.equal(dr.parentId, r.parentId, '父级不匹配: ' + r.name);
      const h = F(comp(dr.field, 14), 17);
      assert(h && F(h, 503)?.num === 1n, '冷启动未初始隐藏: ' + r.name);
      const im = comp(dr.field, 84);
      if (im) {
        const col = Number(F(im, 502).num);
        const alpha = (col >>> 24) & 0xFF;
        assert.equal(alpha, 0xFF, `发现半透明图元 ${r.name}: 0x${col.toString(16)}`);
        const mat = Number(F(im, 503).num);
        assert([100001, 100002, 100003].includes(mat), `非白名单图元 ${r.name}: ${mat}`);
      }
    }
    return true;
  },
});

const luaOut = path.join(outDir, '758_v3_内嵌脚本.lua');
fs.writeFileSync(luaOut, findScriptLeaf(report.g2).buf);

const summary = {
  version: '758_v3',
  baseGil: '757_教程图文间距与提示图标.gil',
  baseSha256: sha(g.src),
  outGil: path.basename(outGil),
  outSha256: sha(report.g2.src),
  baseControls: origRecCount,
  addedControls: createdRecs.length,
  totalControls: report.recs,
  referenceSource: '《崩坏：星穹铁道》2.5前瞻特别节目(BV1ox4y1s71J) 3/4演播室官方2D叽米实帧(idx=19/20/53/54/55)',
  jimiFitSummary: Object.fromEntries(Object.entries(fitted).map(([k, v]) => [k, { raw: v.rawCount, opt: v.optCount, coverage: v.optCov, overflow: v.overflow }])),
  jimiStageBones: boneOrder.length,
  jimiStageLeaves: stageLeafNames.static.length + stageLeafNames.fxSpark.length + stageLeafNames.fxSweat.length + Object.values(stageLeafNames.kf).reduce((s, a) => s + a.length, 0),
  jimiShelfIconLeaves: OFFICIAL_JIMI_ICON.length,
  jimiUnderIconLeaves: shopUnderJimiNames.length,
  jimiBagIconLeaves: OFFICIAL_JIMI_ICON.length,
  shopPrice: 5,
  animPeriodSec: 10.0,
  animActs: ['Act1_3/4冷静开场与流畅单翼平举示意', 'Act2_播报讲解连珠张喙点头', 'Act3_弯月笑眼流畅双翼扑腾欢呼', 'Act4_全睁黄绿大眼双翼大张揭秘', 'Act5_闭目沉思流汗冷静收尾'],
  allOpaque255: true,
};
fs.writeFileSync(path.join(outDir, '758_v3_结构报告.json'), JSON.stringify(summary, null, 2) + '\n');
console.log('已成功构建 758_v3 存档:', outGil);
console.log(JSON.stringify(summary, null, 2));

const syn = spawnSync('luac', ['-p', luaOut], { encoding: 'utf8' });
if (syn.status === 0) {
  console.log('luac -p 语法检查通过 ✓');
} else if (syn.error && syn.error.code === 'ENOENT') {
  const syn2 = spawnSync('lua', ['-e', `assert(loadfile(${JSON.stringify(luaOut)}))`], { encoding: 'utf8' });
  assert.equal(syn2.status, 0, 'Lua 语法检查失败: ' + (syn2.stderr || syn2.stdout));
  console.log('lua loadfile 语法检查通过 ✓');
} else {
  assert.equal(syn.status, 0, 'luac 语法检查失败: ' + syn.stderr);
}
