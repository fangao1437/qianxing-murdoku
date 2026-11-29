// 758_v7：完全按官方 2.5 前瞻实帧重新拟合叽米的剪影、材质与动作比例：
//   1. 回到官方暖黑、深靛蓝、古铜金和暖黄绿眼眸，避免低分辨率下帽身、胸针与披风抢视觉焦点；
//   2. 帽筒压至官方约 35%–37% 总高，白羽改为横向蓬松弯月，白腹恢复梨形主体面积；
//   3. 双翼按 idx54 的柔软展开弧线缩短飞羽，眼喙按 idx19/20 的 3/4 近远关系重拟合；
//   4. 舞台、货架、旧纸和背包继续共用同一套官方图元拟合，输出 758_v7。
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
const outGil = path.join(outDir, '758_星穹叽米动画上架商城_v7.gil');

if (!overwrite) assert(!fs.existsSync(outGil), '758_v7 输出已存在，如需覆盖请传 --overwrite：' + outGil);
fs.mkdirSync(outDir, { recursive: true });

const sha = (b) => createHash('sha256').update(b).digest('hex');
const g = loadTree(baseGil);
assert.equal(
  sha(g.src),
  '3c6b9119a0e72915ef05d436490916cd53edc9ee266c1a7c9e199373ca0a7e18',
  '基准 757 SHA256 不匹配'
);

// ── 1. 官方前瞻 2D 朝左 3/4 视角叽米实测精准色板与原生图元精确拟合（v5） ──
const PAL = {
  ink:          '#241F24',
  inkSoft:      '#3B343D',
  featherWhite: '#FDFDFD',
  featherCream: '#F7F5F6',
  featherShade: '#D3CFD3',
  featherDeep:  '#BEB9BC',
  featherSpot:  '#A6A2A7',
  featherSpotLt:'#C0BBC0',
  hatDark:      '#252026',
  hatMid:       '#342E36',
  hatHi:        '#4A444E',
  hatBand:      '#2E347A',
  hatBandHi:    '#4550A6',
  hatBandDark:  '#1C1F52',
  capeNavy:     '#2E3888',
  capeMid:      '#4352B0',
  capeDark:     '#1E235A',
  capeLining:   '#171A32',
  gold:         '#BC9E72',
  goldHi:       '#D8C29C',
  goldDark:     '#7E6648',
  eyeShadow:    '#4F6C49',
  eyeDarkGreen: '#6B9362',
  eyeGreen:     '#A4BC84',
  eyeBright:    '#CDDAA2',
  eyeGlow:      '#E4ECC2',
  eyePupil:     '#201B22',
  beakDark:     '#231E24',
  beakHi:       '#6B6370',
  mouthPink:    '#DC7784',
  mouthDeep:    '#8D3C49',
  sweatBlue:    '#62C4F6',
  sweatHi:      '#E4F7FF',
  sparkGold:    '#E2A428',
  sparkRim:     '#7E5414',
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
  hatCrownRim:   fitConvexPart('hatCrownRim',   [[-31, -46], [31, -46], [23, -2], [-23, -2]],       PAL.ink,         { useRectPad: true,  maxEls: 5, minCov: 99.6 }),
  hatCrown:      fitConvexPart('hatCrown',      [[-28.8,-44], [28.8,-44], [20.8,-3], [-20.8,-3]],   PAL.hatDark,     { useRectPad: true,  maxEls: 5, minCov: 99.6 }),
  featherBaseRim:fitConvexPart('featherBaseRim',[[-15, -10], [-54, -17], [-48, -36], [-18, -28]],    PAL.ink,         { useRectPad: false, maxEls: 4, minCov: 99.2 }),
  featherBase:   fitConvexPart('featherBase',   [[-16, -11.5],[-51, -18.5],[-46, -33],[-18, -25]],  PAL.featherWhite,{ useRectPad: false, maxEls: 4, minCov: 99.2 }),
  capeRRim:      fitConvexPart('capeRRim',      [[14, -5],  [35, -8], [40, 7],  [31, 16], [18, 9]],  PAL.ink,         { useRectPad: true,  maxEls: 5, minCov: 99.2 }),
  capeRMain:     fitConvexPart('capeRMain',     [[15.8,-3.5],[33.2,-6.2],[38,6.5],[29.5,14.2],[19.5,7.8]], PAL.capeNavy,{ useRectPad: true,  maxEls: 5, minCov: 99.2 }),
  capeLRim:      fitConvexPart('capeLRim',      [[-40, -6], [-28, -3], [-29, 6], [-39, 8], [-43, 2]], PAL.ink,      { useRectPad: true,  maxEls: 5, minCov: 99.2 }),
  capeLMain:     fitConvexPart('capeLMain',     [[-38, -4.5],[-29, -1],[-30,5],[-38,6],[-41,2]], PAL.capeNavy, { useRectPad: true, maxEls: 5, minCov: 99.2 }),
  lapelL:        fitConvexPart('lapelL',        [[-20, -4], [-6, 1], [-10, 7], [-22, 2]],          PAL.hatDark,     { useRectPad: false, maxEls: 4, minCov: 99.2 }),
  lapelR:        fitConvexPart('lapelR',        [[3, 1],   [19, -5], [21, 2],  [8, 7]],            PAL.hatDark,     { useRectPad: false, maxEls: 4, minCov: 99.2 }),
  jabotRim:      fitConvexPart('jabotRim',      [[-5.0, 0], [5.0, 0], [6.2, 10.6], [0, 13.4], [-6.2, 10.6]], PAL.ink, { useRectPad: true,  maxEls: 5, minCov: 99.2 }),
  jabotBody:     fitConvexPart('jabotBody',     [[-3.8, 1.4],[3.8,1.4],[5.0, 9.2],[0, 11.8], [-5.0, 9.2]], PAL.featherWhite, { useRectPad: true, maxEls: 5, minCov: 99.2 }),
  beakClosed:    fitConvexPart('beakClosed',    [[-4.8, -1.5], [4.8, -1.5], [0, 6.2]],                 PAL.beakDark,    { useRectPad: false, maxEls: 2, minCov: 99.5 }),
  sweatCone:     fitConvexPart('sweatCone',     [[0, -12], [6.0, 1], [-6.0, 1]],                     PAL.sweatBlue,   { useRectPad: false, maxEls: 2, minCov: 99.5 }),
};
fs.rmSync(fitTmp, { recursive: true, force: true });

const R = (cx, cy, w, h, color, rot = 0, tag = '') => ({ mat: 100001, cx, cy, w, h, rot, color, tag });
const E = (cx, cy, w, h, color, rot = 0, tag = '') => ({ mat: 100002, cx, cy, w, h, rot, color, tag });
const T = (cx, cy, w, h, color, rot = 0, tag = '') => ({ mat: 100003, cx, cy, w, h, rot, color, tag });
const fromFit = (fitObj, dx = 0, dy = 0, tag = '') =>
  fitObj.elements.map((e, i) => ({ ...e, cx: +(e.cx + dx).toFixed(2), cy: +(e.cy + dy).toFixed(2), tag: `${tag}_${i}` }));

function makeSmoothWing(side, prefix) {
  const s = side;
  const sc = s === -1 ? 0.86 : 0.89;
  return [
    E(s *  8.0 * sc, 27 * sc,  8.4 * sc, 18.0* sc, PAL.ink,          s * -18, `${prefix}_f1r`),
    E(s *  4.8 * sc, 31 * sc,  9.0 * sc, 20.0* sc, PAL.ink,          s *  -9, `${prefix}_f2r`),
    E(s *  0.8 * sc, 32 * sc,  8.8 * sc, 19.0* sc, PAL.ink,          s *   0, `${prefix}_f3r`),
    E(s * -2.4 * sc, 29 * sc,  8.0 * sc, 16.0* sc, PAL.ink,          s *   9, `${prefix}_f4r`),
    E(s *  5.2 * sc, 15 * sc, 17.5 * sc, 31.0* sc, PAL.ink,          s * -11, `${prefix}_m1r`),
    E(s *  2.4 * sc,  7 * sc, 16.0 * sc, 20.0* sc, PAL.ink,          s * -17, `${prefix}_m2r`),
    E(s *  7.6 * sc, 26.5*sc,  6.2 * sc, 15.5* sc, PAL.featherShade, s * -18, `${prefix}_f1s`),
    E(s *  4.5 * sc, 30.5*sc,  6.8 * sc, 17.5* sc, PAL.featherShade, s *  -9, `${prefix}_f2s`),
    E(s *  0.7 * sc, 31.5*sc,  6.6 * sc, 16.5* sc, PAL.featherShade, s *   0, `${prefix}_f3s`),
    E(s * -2.3 * sc, 28.5*sc,  6.0 * sc, 13.5* sc, PAL.featherShade, s *   9, `${prefix}_f4s`),
    E(s *  7.0 * sc, 25.5*sc,  5.5 * sc, 14.0* sc, PAL.featherWhite, s * -18, `${prefix}_f1w`),
    E(s *  4.0 * sc, 29.5*sc,  5.8 * sc, 15.5* sc, PAL.featherWhite, s *  -9, `${prefix}_f2w`),
    E(s *  0.6 * sc, 30.5*sc,  5.6 * sc, 14.5* sc, PAL.featherWhite, s *   0, `${prefix}_f3w`),
    E(s * -2.5 * sc, 27.5*sc,  5.2 * sc, 12.0* sc, PAL.featherWhite, s *   9, `${prefix}_f4w`),
    E(s *  4.8 * sc, 15 * sc, 14.8 * sc, 28.0* sc, PAL.featherShade, s * -11, `${prefix}_m1s`),
    E(s *  2.2 * sc,  7 * sc, 13.5 * sc, 17.5* sc, PAL.featherShade, s * -17, `${prefix}_m2s`),
    E(s *  4.2 * sc, 14.0*sc, 13.4 * sc, 26.0* sc, PAL.featherWhite, s * -11, `${prefix}_m1w`),
    E(s *  2.0 * sc,  6.5*sc, 12.2 * sc, 16.0* sc, PAL.featherWhite, s * -17, `${prefix}_m2w`),
    E(s *  5.8 * sc, 10.5*sc,  7.2 * sc,  2.5* sc, PAL.featherSpot,  s * -14, `${prefix}_sp1`),
    E(s *  7.8 * sc, 18.0*sc,  7.6 * sc,  2.5* sc, PAL.featherSpot,  s * -12, `${prefix}_sp2`),
    E(s *  4.0 * sc, 23.0*sc,  6.8 * sc,  2.4* sc, PAL.featherSpotLt,s *  -8, `${prefix}_sp3`),
    E(s *  7.0 * sc, 28.5*sc,  6.8 * sc,  2.4* sc, PAL.featherSpotLt,s * -12, `${prefix}_sp4`),
  ];
}

// ── 2. 官方前瞻 2D 朝左 3/4 视角紧凑竖梨形高精叽米 10 级分层骨骼模型（v6） ──
const OFFICIAL_JIMI_RIG = {
  shadow: {
    parent: 'stage', cx: 0, cy: 82,
    parts: [
      E(0, 0, 106, 13, PAL.groundShadow, 0, 'ground_shadow'),
      E(-1.5, 0, 74, 7.5, '#B39672', 0, 'ground_shadow_core'),
    ],
  },
  wingL: {
    parent: 'body', cx: -42, cy: 14, rot0: 11,
    parts: makeSmoothWing(-1, 'wl'),
  },
  body: {
    parent: 'stage', cx: 0, cy: 16,
    parts: [
      E(-24, 60, 6.8, 9.4,  PAL.ink, 16,  'cl_l1'),
      E(-18, 61, 7.4, 10.4, PAL.ink, 3,   'cl_l2'),
      E(-12, 60, 6.8, 9.4,  PAL.ink,-13,  'cl_l3'),
      E(-18, 58, 2.4, 2.4,  PAL.beakHi,0, 'cl_lhi'),
      E(9,   60, 7.0, 9.6,  PAL.ink, 13,  'cl_r1'),
      E(16,  61, 7.8, 10.8, PAL.ink, -3,  'cl_r2'),
      E(23,  59, 7.0, 9.6,  PAL.ink,-16,  'cl_r3'),
      E(16,  58, 2.6, 2.6,  PAL.beakHi,0, 'cl_rhi'),

      E(1,   20, 148, 88, PAL.ink, -1,   'owl_lo_rim'),
      E(-1, -16, 118, 84, PAL.ink,  1,   'owl_hi_rim'),
      E(-38, -7,  22, 30, PAL.ink, 11,   'owl_cheekL_rim'),
      E(39,  -6,  24, 32, PAL.ink, -11,  'owl_cheekR_rim'),
      E(1,   20, 143, 83, PAL.featherShade, -1, 'owl_lo_sh'),
      E(-1, -16, 113, 79, PAL.featherShade,  1, 'owl_hi_sh'),
      E(-37, -6, 18.8,25.0,PAL.featherShade, 11, 'owl_cheekL_sh'),
      E(38,  -5, 20.8,27.0,PAL.featherShade,-11, 'owl_cheekR_sh'),
      E(-1,  18, 136, 77.0, PAL.featherWhite, -1, 'owl_lo_wh'),
      E(-2.5,-17, 108, 74.0, PAL.featherWhite, 1, 'owl_hi_wh'),
      E(-36, -7, 16.6,22.0,PAL.featherWhite, 11, 'owl_cheekL_wh'),
      E(36,  -6, 18.4,24.0,PAL.featherWhite,-11, 'owl_cheekR_wh'),
      E(4,   54, 82, 8, PAL.featherShade, -1, 'owl_belly_sh'),
      E(-2,  46,  84,  25,  PAL.featherWhite,  0,  'owl_belly_wh'),

      E(-26, -45, 8.2, 2.7, PAL.featherSpot, 20,  'sp_h1'),
      E(-10, -50, 8.0, 2.6, PAL.featherSpot,  8,  'sp_h2'),
      E(20,  -46, 8.2, 2.7, PAL.featherSpot,-16,  'sp_h3'),
      E(34,  -34, 7.8, 2.6, PAL.featherSpot,-24,  'sp_h4'),
      E(-39, -22, 7.4, 2.5, PAL.featherSpot, 26,  'sp_h5'),
      E(39,  -14, 7.4, 2.5, PAL.featherSpotLt,-24,'sp_h6'),
      E(-35,  34, 8.0, 2.8, PAL.featherSpot, 14,  'sp_b1'),
      E(-40,  44, 7.4, 2.6, PAL.featherSpot, 10,  'sp_b2'),
      E(-22,  54, 7.2, 2.5, PAL.featherSpotLt, 6, 'sp_b3'),
      E(30,   53, 7.2, 2.5, PAL.featherSpotLt,-10,'sp_b4'),

      ...fromFit(fitted.capeLRim,  -3, 11, 'cape_l_rim'),
      ...fromFit(fitted.capeLMain, -3, 11, 'cape_l_main'),
      R(-33,  8.5, 16, 1.3, PAL.gold, -12, 'cape_l_gtop'),
      R(-26.5,16.0,1.3,10,  PAL.gold,  18, 'cape_l_gedge'),
      R(-34, 20.5, 15, 1.3, PAL.gold,  10, 'cape_l_gbot'),

      ...fromFit(fitted.jabotRim,  -8, 14, 'jabot_rim'),
      ...fromFit(fitted.jabotBody, -8, 14, 'jabot_body'),
      E(-8, 19.8, 9.6, 3.2, PAL.featherShade, 0, 'jb_sh1'),
      E(-8, 18.6, 8.6, 2.8, PAL.featherWhite, 0, 'jb_w1'),
      E(-8, 23.6,10.8, 3.4, PAL.featherShade, 0, 'jb_sh2'),
      E(-8, 22.4, 9.8, 3.0, PAL.featherWhite, 0, 'jb_w2'),

      ...fromFit(fitted.lapelL, -8, 11, 'lapel_l'),
      ...fromFit(fitted.lapelR, -8, 11, 'lapel_r'),
      R(-21, 15.5, 18, 1.3, PAL.gold, -22, 'lapel_lg'),
      R(5,   15.5, 18, 1.3, PAL.gold,  20, 'lapel_rg'),

      E(-8, 13.0, 13.5, 13.5, PAL.ink,      0, 'br_ink'),
      E(-8, 13.0, 11.0, 11.0, PAL.goldDark, 0, 'br_rim'),
      E(-8, 13.0,  8.6,  8.6, PAL.gold,     0, 'br_face'),
      E(-9.0,11.7, 3.0,  2.4, PAL.goldHi, -25, 'br_hi'),
      R(-8, 13.0,  6.6,  1.3, PAL.goldDark, 45, 'br_x1'),
      R(-8, 13.0,  6.6,  1.3, PAL.goldDark,-45, 'br_x2'),
      E(-8, 13.0,  2.2,  2.2, PAL.goldHi,    0, 'br_center'),
    ],
  },
  capeR: {
    parent: 'body', cx: 5, cy: 8,
    parts: [
      ...fromFit(fitted.capeRRim,  0, 0, 'cr_rim'),
      R(31, 6,   7,  8, PAL.capeLining, 16, 'cr_in'),
      ...fromFit(fitted.capeRMain, 0, 0, 'cr_main'),
      R(27, 3,   6.0,11,PAL.capeMid,  16, 'cr_hi1'),
      R(34, 5,   4,  9, PAL.capeDark, 14, 'cr_sh1'),
      R(25, -4.5,18, 1.1, PAL.gold, 11, 'cr_gtop'),
      R(16.5,1.5,1.1,10,  PAL.gold, 22, 'cr_gedge'),
      R(26, 9.2,14, 1.1, PAL.gold, -24, 'cr_gbot'),
      R(37,  1,  1.1,10,  PAL.gold, 16, 'cr_gout'),
      E(25.5,3,  2.7, 2.7, PAL.goldDark, 0, 'cb_1r'),
      E(25.5,3,  1.7, 1.7, PAL.goldHi,   0, 'cb_1'),
      E(29.5,7.0, 2.7, 2.7, PAL.goldDark, 0, 'cb_2r'),
      E(29.5,7.0, 1.7, 1.7, PAL.goldHi,   0, 'cb_2'),
    ],
  },
  wingR: {
    parent: 'body', cx: 43, cy: 14, rot0: -11,
    parts: makeSmoothWing(1, 'wr'),
  },
  face: {
    parent: 'body', cx: -7, cy: -13,
    parts: [
      E(-18, 8.2, 21, 13, PAL.featherCream, -4, 'fd_l'),
      E(18,  7.8, 24, 14, PAL.featherCream,  4, 'fd_r'),
    ],
    keyframes: {
      eye_calm: [
        E(-16.0, 0.5, 21.0, 21.0, PAL.ink, -3, 'ec_l_rim'),
        E(-16.0, 0.5, 18.0, 18.0, PAL.eyeShadow, -3, 'ec_l_sh'),
        E(-16.0, 1.6, 17.2, 16.0, PAL.eyeDarkGreen, -3, 'ec_l_dg'),
        E(-16.0, 3.0, 15.8, 13.0, PAL.eyeGreen, -3, 'ec_l_g'),
        E(-17.8, 5.8, 13.0,  7.8, PAL.eyeBright,    -3, 'ec_l_br'),
        E(-17.8, 7.6,  8.8,  4.0, PAL.eyeGlow,      -3, 'ec_l_gl'),
        E(-18.8, 2.0,  7.8,  9.6, PAL.eyePupil,      0, 'ec_l_p'),
        E(-20.8,-0.2,  3.8,  3.8, PAL.featherWhite,  0, 'ec_l_hi1'),
        E(-16.0, 5.2,  2.1,  2.1, PAL.featherWhite,  0, 'ec_l_hi2'),
        R(-17.8, -8.2,25.0,  9.6, PAL.featherWhite, -5, 'ec_l_cut'),
        R(-17.8, -3.5,23.2,  2.3, PAL.ink,          -5, 'ec_l_lid'),
        T(-29.2, -4.8, 4.0,  5.6, PAL.ink,         -58, 'ec_l_lash'),
        R(-17.5, -9.8,14.8,  1.2, PAL.featherSpotLt,-5, 'ec_l_fold'),

        E(20.0, 0.0, 27.0, 23.5, PAL.ink, 2, 'ec_r_rim'),
        E(20.0, 0.0, 23.8, 20.5, PAL.eyeShadow, 2, 'ec_r_sh'),
        E(20.0, 1.1, 22.8, 18.2, PAL.eyeDarkGreen, 2, 'ec_r_dg'),
        E(20.0, 2.4, 21.0, 15.4, PAL.eyeGreen, 2, 'ec_r_g'),
        E(20.0, 5.4, 16.4, 8.8, PAL.eyeBright, 2, 'ec_r_br'),
        E(20.0, 7.4, 11.0, 4.6, PAL.eyeGlow, 2, 'ec_r_gl'),
        E(18.5, 1.4, 8.8, 10.6, PAL.eyePupil, 0, 'ec_r_p'),
        E(14.5, -0.8,  4.2,  4.2, PAL.featherWhite,  0, 'ec_r_hi1'),
        E(20.2,  5.0,  2.3,  2.3, PAL.featherWhite,  0, 'ec_r_hi2'),
        R(18.2,  -9.2,29.0,  9.2, PAL.featherWhite,  5, 'ec_r_cut'),
        R(18.2,  -4.8,27.0,  2.4, PAL.ink,           5, 'ec_r_lid'),
        T(31.8,  -6.2, 4.4,  6.2, PAL.ink,          58, 'ec_r_lash'),
        R(17.8, -10.8,17.5,  1.3, PAL.featherSpotLt, 5, 'ec_r_fold'),
      ],
      eye_deadpan: [
        E(-17.8, 0.5, 22.0, 21.8, PAL.ink,          -2, 'ed_l_rim'),
        E(-17.8, 0.5, 19.0, 18.8, PAL.eyeShadow,    -2, 'ed_l_sh'),
        E(-17.8, 2.0, 18.0, 15.6, PAL.eyeDarkGreen, -2, 'ed_l_dg'),
        E(-17.8, 3.6, 16.4, 12.2, PAL.eyeGreen,     -2, 'ed_l_g'),
        E(-17.8, 6.5, 12.6,  6.8, PAL.eyeBright,    -2, 'ed_l_br'),
        E(-14.8, 3.2,  7.5,  8.8, PAL.eyePupil,      0, 'ed_l_p'),
        E(-16.8, 2.2,  3.3,  3.3, PAL.featherWhite,  0, 'ed_l_hi1'),
        R(-17.8, -6.8,25.0, 12.2, PAL.featherWhite, -3, 'ed_l_cut'),
        R(-17.8, -1.0,23.2,  2.4, PAL.ink,          -3, 'ed_l_lid'),
        T(-29.4, -2.2, 4.0,  5.4, PAL.ink,         -58, 'ed_l_lash'),

        E(18.2,  0.0, 26.0, 22.8, PAL.ink,           2, 'ed_r_rim'),
        E(18.2,  0.0, 22.8, 19.8, PAL.eyeShadow,     2, 'ed_r_sh'),
        E(18.2,  1.6, 21.6, 16.2, PAL.eyeDarkGreen,  2, 'ed_r_dg'),
        E(18.2,  3.2, 19.8, 12.8, PAL.eyeGreen,      2, 'ed_r_g'),
        E(18.2,  6.3, 15.2,  7.2, PAL.eyeBright,     2, 'ed_r_br'),
        E(21.8,  2.8,  8.2,  9.4, PAL.eyePupil,      0, 'ed_r_p'),
        E(19.4,  2.0,  3.6,  3.6, PAL.featherWhite,  0, 'ed_r_hi1'),
        R(18.2,  -7.4,29.2, 12.6, PAL.featherWhite,  3, 'ed_r_cut'),
        R(18.2,  -1.4,27.2,  2.5, PAL.ink,           3, 'ed_r_lid'),
        T(32.0,  -2.6, 4.4,  6.0, PAL.ink,          58, 'ed_r_lash'),
      ],
      eye_smile: [
        E(-17.8, 2.8, 20.8, 13.4, PAL.ink,          -4, 'es_l_o'),
        E(-17.8, 5.6, 19.5, 12.0, PAL.featherWhite, -4, 'es_l_i'),
        T(-28.0, 1.5,  4.0,  5.4, PAL.ink,         -56, 'es_l_tip'),
        E(18.2,  2.5, 24.4, 14.8, PAL.ink,           4, 'es_r_o'),
        E(18.2,  5.5, 23.0, 13.4, PAL.featherWhite,  4, 'es_r_i'),
        T(30.4,  1.2,  4.4,  5.8, PAL.ink,          56, 'es_r_tip'),
      ],
      eye_wide: [
        E(-17.8, 0.5, 23.0, 23.2, PAL.ink,          -2, 'ew_l_rim'),
        E(-17.8, 0.5, 20.0, 20.2, PAL.eyeDarkGreen, -2, 'ew_l_dg'),
        E(-17.8, 1.6, 18.2, 16.8, PAL.eyeGreen,     -2, 'ew_l_g'),
        E(-17.8, 5.8, 14.2,  9.0, PAL.eyeBright,    -2, 'ew_l_br'),
        E(-17.8, 7.8,  9.6,  4.4, PAL.eyeGlow,      -2, 'ew_l_gl'),
        E(-18.6, 0.5,  8.4, 12.0, PAL.eyePupil,      0, 'ew_l_p'),
        E(-21.4,-3.0,  4.4,  4.4, PAL.featherWhite,  0, 'ew_l_hi1'),
        E(-15.2, 5.2,  2.3,  2.3, PAL.featherWhite,  0, 'ew_l_hi2'),
        T(-29.5,-2.8,  4.2,  5.8, PAL.ink,         -56, 'ew_l_lash'),

        E(18.2,  0.0, 27.0, 24.6, PAL.ink,           2, 'ew_r_rim'),
        E(18.2,  0.0, 23.8, 21.4, PAL.eyeDarkGreen,  2, 'ew_r_dg'),
        E(18.2,  1.3, 21.6, 17.8, PAL.eyeGreen,      2, 'ew_r_g'),
        E(18.2,  5.6, 16.8,  9.6, PAL.eyeBright,     2, 'ew_r_br'),
        E(18.2,  7.8, 11.4,  4.8, PAL.eyeGlow,       2, 'ew_r_gl'),
        E(17.1,  0.0,  9.2, 13.0, PAL.eyePupil,      0, 'ew_r_p'),
        E(14.0, -3.5,  4.8,  4.8, PAL.featherWhite,  0, 'ew_r_hi1'),
        E(21.0,  5.4,  2.5,  2.5, PAL.featherWhite,  0, 'ew_r_hi2'),
        T(32.0, -3.2,  4.6,  6.2, PAL.ink,          56, 'ew_r_lash'),
      ],
      eye_think: [
        E(-17.8, 0.8, 20.5, 11.0, PAL.ink,          -5, 'et_l_o'),
        E(-17.8,-1.6, 19.6, 10.4, PAL.featherWhite, -5, 'et_l_i'),
        T(-28.0, 1.5,  3.8,  5.2, PAL.ink,         -60, 'et_l_tip'),
        E(18.2,  0.4, 23.6, 11.8, PAL.ink,           5, 'et_r_o'),
        E(18.2, -2.0, 22.6, 11.0, PAL.featherWhite,  5, 'et_r_i'),
        T(30.2,  1.2,  4.2,  5.6, PAL.ink,          60, 'et_r_tip'),
      ],
      beak_closed: [
        ...fromFit(fitted.beakClosed, -1.2, 6.8, 'bk_c'),
        E(-1.2, 5.0, 5.8, 3.0, PAL.beakDark, 0, 'bk_ctop'),
        E(-1.6, 4.2, 2.8, 1.3, PAL.beakHi, -14, 'bk_chi'),
      ],
      beak_open: [
        E(-1.2,  8.2,  7.8,  7.2, PAL.ink, 0, 'bk_orim'),
        E(-1.2,  8.2,  6.0,  5.4, PAL.mouthDeep, 0, 'bk_odeep'),
        E(-1.2,  9.2,  5.0,  3.8, PAL.mouthPink, 0, 'bk_opink'),
        E(-1.2,  4.5,  7.8,  3.6, PAL.beakDark, 0, 'bk_oup_r'),
        T(-1.2,  3.7,  8.0,  3.6, PAL.beakDark, 0, 'bk_oup'),
        E(-1.8,  3.8,  3.4,  1.5, PAL.beakHi,  -12, 'bk_ohi'),
        T(-1.2, 11.8,  5.8,  3.0, PAL.beakDark,180, 'bk_odn'),
      ],
    },
  },
  hat: {
    parent: 'body', cx: 7.5, cy: -44, rot0: -9,
    parts: [
      ...fromFit(fitted.featherBaseRim, 0, 0, 'fb_rim'),
      E(-36, -25, 25, 13.5, PAL.ink, 20, 'f_arc1_rim'),
      E(-47, -20, 16.0, 10.5, PAL.ink, -12, 'f_arc2_rim'),
      E(-27, -15, 18, 10.5, PAL.ink, 10, 'f_sub_rim'),
      ...fromFit(fitted.featherBase,    0, 0, 'fb_wh'),
      E(-36, -25, 21.5,10.8, PAL.featherShade, 20, 'f_arc1_sh'),
      E(-35, -26, 20.0,9.2, PAL.featherWhite, 20, 'f_arc1_wh'),
      E(-46, -20, 12.0,7.4, PAL.featherWhite,-12, 'f_arc2_wh'),
      E(-27, -15, 14.5,7.6, PAL.featherShade, 10, 'f_sub_sh'),
      E(-26.5,-15.2,13.0,6.4, PAL.featherWhite, 10, 'f_sub_wh'),
      R(-31,-22, 26, 1.2, PAL.featherShade, 18, 'f_quill'),

      ...fromFit(fitted.hatCrownRim, 0, 0, 'hc_rim'),
      ...fromFit(fitted.hatCrown,    0, 0, 'hc_body'),
      E(0, -44.0, 58, 7.8, PAL.hatMid, 0, 'hc_top'),
      E(0, -44.0, 46, 4.6, PAL.hatDark, 0, 'hc_topin'),
      R(-9.5,-23, 4.4, 23, PAL.hatHi, 7, 'hc_hi1'),
      R(-3.5,-23, 2.0, 22, PAL.hatMid, 4, 'hc_hi2'),

      R(0, -10.5, 46, 10.6, PAL.hatBand, 0, 'hb_main'),
      R(-8,-10.5, 16, 4.2, PAL.hatBandHi, 0, 'hb_hi'),
      R(13,-10.5, 9, 8.8, PAL.hatBandDark, 0, 'hb_sh'),
      R(0, -15.8, 46, 1.2, PAL.gold, 0, 'hb_gt'),
      R(0,  -5.2, 46, 1.1, PAL.gold, 0, 'hb_gb'),

      E(0,  1.5, 78, 10.8, PAL.ink, 0, 'hbr_rim'),
      E(0,  0.5, 74, 8.6, PAL.hatDark, 0, 'hbr_main'),
      E(0, -0.7, 62, 4.0, PAL.hatHi, 0, 'hbr_hi'),
      E(0,  0.8, 54, 3.4, PAL.hatDark, 0, 'hbr_in'),

      E(-16, -11.2, 15, 15, PAL.ink, 0, 'hbg_ink'),
      R(-16, -11.2, 12.5, 2.8, PAL.gold, 0, 'hbg_p1'),
      R(-16, -11.2, 12.5, 2.8, PAL.gold, 90, 'hbg_p2'),
      R(-16, -11.2, 12.5, 2.8, PAL.gold, 45, 'hbg_p3'),
      R(-16, -11.2, 12.5, 2.8, PAL.gold, -45, 'hbg_p4'),
      E(-16, -11.2, 9.8, 9.8, PAL.goldDark, 0, 'hbg_ring'),
      E(-16, -11.2, 5.8, 5.8, PAL.goldHi, 0, 'hbg_core'),
    ],
  },
  fxSweat: {
    parent: 'face', cx: 36, cy: -13,
    parts: [
      ...fromFit(fitted.sweatCone, 0, 0, 'sw_cone'),
      E(0, 2.2, 12, 12, PAL.sweatBlue, 0, 'sw_drop'),
      E(-2.0, 0.7, 3.5, 4.4, PAL.sweatHi, 15, 'sw_hi'),
    ],
  },
  fxSparkL: {
    parent: 'stage', cx: -64, cy: -42,
    parts: [
      T(0, -7.2, 6.8, 13.5, PAL.sparkRim,  0, 'sp_ltr'),
      T(0,  7.2, 6.8, 13.5, PAL.sparkRim,180, 'sp_lbr'),
      T(-7.2, 0, 6.8, 13.5, PAL.sparkRim, 90, 'sp_llr'),
      T( 7.2, 0, 6.8, 13.5, PAL.sparkRim,-90, 'sp_lrr'),
      T(0, -6.8, 4.8, 10.8, PAL.sparkGold, 0, 'sp_lt'),
      T(0,  6.8, 4.8, 10.8, PAL.sparkGold,180,'sp_lb'),
      T(-6.8, 0, 4.8, 10.8, PAL.sparkGold, 90,'sp_ll'),
      T( 6.8, 0, 4.8, 10.8, PAL.sparkGold,-90,'sp_lr'),
      E(0,  0,   5.2,  5.2, PAL.featherWhite, 0, 'sp_lc'),
    ],
  },
  fxSparkR: {
    parent: 'stage', cx: 64, cy: -44,
    parts: [
      T(0, -6.2, 6.0, 11.8, PAL.sparkRim,  0, 'sp_rtr'),
      T(0,  6.2, 6.0, 11.8, PAL.sparkRim,180, 'sp_rbr'),
      T(-6.2, 0, 6.0, 11.8, PAL.sparkRim, 90, 'sp_rlr'),
      T( 6.2, 0, 6.0, 11.8, PAL.sparkRim,-90, 'sp_rrr'),
      T(0, -5.8, 4.2,  9.2, PAL.sparkGold, 0, 'sp_rt'),
      T(0,  5.8, 4.2,  9.2, PAL.sparkGold,180,'sp_rb'),
      T(-5.8, 0, 4.2,  9.2, PAL.sparkGold, 90,'sp_rl'),
      T( 5.8, 0, 4.2,  9.2, PAL.sparkGold,-90,'sp_rr'),
      E(0,  0,   4.6,  4.6, PAL.featherWhite, 0, 'sp_rc'),
    ],
  },
};

const OFFICIAL_JIMI_ICON = [
  E(-17, 60, 11, 7.0, PAL.ink, 8,  'i_cl'),
  E(15,  60, 12, 7.2, PAL.ink, -8, 'i_cr'),
  E(-44, 29, 16, 36, PAL.ink, 11,  'i_wlr'),
  E(-43, 28, 12, 31, PAL.featherWhite, 11, 'i_wlw'),
  E(45,  29, 17, 38, PAL.ink, -11, 'i_wrr'),
  E(44,  28, 13, 32, PAL.featherWhite,-11, 'i_wrw'),
  E(43,  32,  7, 2.5, PAL.featherSpot,-11, 'i_wrsp'),
  E(1,   21, 121, 84, PAL.ink, -1, 'i_blr'),
  E(-1, -16,  94, 74, PAL.ink,  1, 'i_bur'),
  E(1,   21, 116, 79, PAL.featherShade, -1, 'i_bls'),
  E(-1, -16,  89, 69, PAL.featherShade,  1, 'i_bus'),
  E(-1,  19, 110, 74, PAL.featherWhite, -1, 'i_blw'),
  E(-2.5,-17, 85, 65, PAL.featherWhite,  1, 'i_buw'),
  E(-22, -41, 7.8, 2.6, PAL.featherSpot,  18, 'i_sp1'),
  E(20,  -42, 7.8, 2.6, PAL.featherSpot, -14, 'i_sp2'),
  E(-31,  33, 7.8, 2.6, PAL.featherSpot,  14, 'i_sp3'),
  R(-32, 14, 15, 11, PAL.capeNavy, -12, 'i_cl'),
  R(-32,  8.5,15, 1.4,PAL.gold,    -12, 'i_clg'),
  R(30,  15, 20, 16, PAL.ink,       14, 'i_crr'),
  R(30,  15, 16.5,12.5,PAL.capeNavy,14, 'i_crm'),
  R(23,  14, 1.4,12, PAL.gold,      14, 'i_crg1'),
  R(30,  21, 15, 1.4,PAL.gold,     -14, 'i_crg2'),
  E(30,  13, 2.7,2.7,PAL.goldHi,     0, 'i_cb1'),
  E(32.5,17.5,2.7,2.7,PAL.goldHi,    0, 'i_cb2'),
  R(-8,  23, 10.8,12.0, PAL.ink, 0, 'i_jbr'),
  R(-8,  23,  8.4, 9.5, PAL.featherWhite, 0, 'i_jbw'),
  R(-18, 13, 15.5, 6.0, PAL.hatDark, -20, 'i_lpl'),
  R(4,   13, 16.5, 6.0, PAL.hatDark,  18, 'i_lpr'),
  E(-8,  13, 13.8,13.8, PAL.ink, 0, 'i_brr'),
  E(-8,  13, 10.4,10.4, PAL.gold,0, 'i_brm'),
  R(-8,  13,  7.0, 1.5, PAL.goldDark,  45, 'i_brx1'),
  R(-8,  13,  7.0, 1.5, PAL.goldDark, -45, 'i_brx2'),
  E(-25, -12.0,20.2,19.8, PAL.ink, -3, 'i_elr'),
  E(-25, -11.0,17.2,16.4, PAL.eyeGreen, -3, 'i_elg'),
  E(-25,  -7.4,12.0, 7.2, PAL.eyeBright,-3, 'i_elb'),
  E(-25.8,-9.8, 7.0, 8.8, PAL.eyePupil,  0, 'i_elp'),
  E(-27.5,-11.4,3.2, 3.2, PAL.featherWhite, 0, 'i_elh'),
  R(-25, -19.8,22.5, 8.8, PAL.featherWhite,-5, 'i_elc'),
  R(-25, -15.2,21.0, 2.2, PAL.ink, -5, 'i_ell'),
  E(9.5, -12.5,23.8,20.8, PAL.ink, 2, 'i_err'),
  E(9.5, -11.5,20.6,17.4, PAL.eyeGreen, 2, 'i_erg'),
  E(9.5,  -7.6,14.2, 8.0, PAL.eyeBright,2, 'i_erb'),
  E(8.2, -10.5, 8.0, 9.8, PAL.eyePupil, 0, 'i_erp'),
  E(6.2, -12.4, 3.7, 3.7, PAL.featherWhite, 0, 'i_erh'),
  R(9.5, -21.0,26.0, 8.6, PAL.featherWhite, 5, 'i_erc'),
  R(9.5, -16.6,24.4, 2.3, PAL.ink, 5, 'i_erl'),
  E(-9.5, -6.5, 6.8, 3.4, PAL.beakDark, 0, 'i_bkt'),
  T(-9.5, -3.7, 7.2, 5.2, PAL.beakDark, 180, 'i_bk'),
  E(-25, -58, 23, 15.5, PAL.ink,         22, 'i_hfr'),
  E(-25, -58, 18.5,11.8,PAL.featherWhite,22, 'i_hfw'),
  E(-34, -54, 11.5, 9.0,PAL.featherWhite,-18,'i_hft'),
  R(8.5, -63, 37, 33, PAL.hatDark,     -10, 'i_hc'),
  R(1.5, -64,  4.8,25, PAL.hatHi,       -7, 'i_hchi'),
  R(7,   -51, 37,  9.2,PAL.hatBand,    -10, 'i_hb'),
  R(7,   -55.6,37, 1.5,PAL.gold,       -10, 'i_hbg'),
  E(6,   -44, 60,  9.5,PAL.hatDark,    -10, 'i_hbr'),
  E(-8,  -53, 12.0,12.0,PAL.gold,      -10, 'i_hbg1'),
  E(-8,  -53,  5.6, 5.6,PAL.goldHi,    -10, 'i_hbg2'),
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

const SHELF_CX = 957, SHELF_CY = 328, SHELF_K = 0.96;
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
const UNDER_JIMI_CX = -122.33, UNDER_JIMI_CY = 161.5, UNDER_JIMI_K = 0.74;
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
const STAGE_SCALE = 0.74;
const STAGE_CX = -122.33;
const STAGE_CY = -6.5;
const animTopPath = 'root/econ.ui742/econ.shop736.anim.sheet/econ.shop736.anim.top';
const stageRec = makeContainer('econ.shop736.jimi.stage', shopAnimTop, animTopPath, STAGE_CX, STAGE_CY, 174, 152, true, 0);
const stagePath = `${animTopPath}/econ.shop736.jimi.stage`;

const boneRecs = { stage: stageRec };
const bonePaths = { stage: stagePath };
const stageLeafNames = { static: [], kf: {}, fxSpark: [], fxSweat: [] };
const boneOrder = ['shadow', 'body', 'wingL', 'wingR', 'capeR', 'face', 'hat', 'fxSweat', 'fxSparkL', 'fxSparkR'];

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

  // body 内精确朝左 3/4 Z-order：wingL（远侧左翼在身体后方）-> body 主体 -> capeR 近侧右肩披风 -> wingR（近侧右翼在披风外侧）-> face -> hat
  if (bName === 'body') {
    buildBone('wingL');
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
    buildBone('capeR');
    buildBone('wingR');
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
const BAG_K = 1.36;
for (let i = 0; i < OFFICIAL_JIMI_ICON.length; i++) {
  const p = OFFICIAL_JIMI_ICON[i];
  const nm = `econ.bag741.item.jimi.${i + 1}`;
  const dx = 136 + (p.cx - p.w / 2) * BAG_K;
  const dy = 172 + (p.cy - p.h / 2) * BAG_K;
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

  local bodyX, bodyY = 0, 16 + breath * 1.2
  local bodySx, bodySy = 1 - breath * 0.010, 1 + breath * 0.012
  local bodyRot = 0
  local faceX, faceY, faceRot = -9.5, -13, 0
  -- v6 朝左 3/4 视角紧凑竖梨形流畅双翼基态：wingL rot0=+11（贴合左腹），wingR rot0=-11（贴合右腹）
  local wingLRot = 11
  local wingRRot = -11
  local capeRRot = 1.6 * math.sin(2 * JIMI758_PI * t / 2.0 - 0.7)
  local hatX, hatY, hatRot = 7.5, -44, -10 + 1.4 * math.sin(2 * JIMI758_PI * t / 2.0 - 0.5)
  local shadowSx, shadowSy = 1, 1

  local eyeMode = "eye_calm"
  local beakOpen = false
  local sparkOn, sparkScale, sparkRot, sparkDx, sparkDy = false, 0.01, 0, 0, 0
  local sweatOn, sweatY, sweatSy = false, -13, 1

  if t < 2.2 then
    -- Act 1 [0.0-2.2s]: 演播室朝左 3/4 冷静开场 + 画面左翼单翅优雅平举示意（对照 2.5 前瞻 idx=55）+ 眨眼
    local u = t / 2.2
    local rk = math.sin(JIMI758_PI * j758_clamp((u - 0.20) / 0.60, 0, 1)) ^ 1.2
    wingLRot = wingLRot - 66.0 * rk
    wingRRot = wingRRot + 10.0 * rk
    bodyRot = 2.0 * rk
    faceRot = -1.8 * rk
    capeRRot = capeRRot + 5.0 * rk
    hatRot = hatRot - 2.0 * math.sin(JIMI758_PI * u)
    if t >= 1.72 and t <= 1.86 then eyeMode = "eye_think" end
  elseif t < 4.4 then
    -- Act 2 [2.2-4.4s]: 前瞻播报讲解（精致小黑钩喙连珠开合 + 节奏点头 + 左翼手势节拍 + 右肩披风摆动）
    local u = (t - 2.2) / 2.2
    local env = math.sin(JIMI758_PI * u) ^ 0.7
    local beat = math.sin(2 * JIMI758_PI * (t - 2.2) / 0.55)
    bodyY = bodyY - 2.5 * math.abs(beat) * env
    bodyRot = -3.0 * beat * env
    faceY = faceY + 1.8 * beat * env
    faceRot = -2.6 * math.sin(4 * JIMI758_PI * u) * env
    wingLRot = wingLRot + (-38.0 - 18.0 * math.sin(5 * JIMI758_PI * u)) * env
    wingRRot = wingRRot + (18.0 + 12.0 * math.sin(5 * JIMI758_PI * u)) * env
    capeRRot = capeRRot + 6.0 * env - 3.5 * math.sin(5 * JIMI758_PI * u - 0.5) * env
    hatY = hatY - 2.0 * math.max(0, -beat) * env
    hatRot = hatRot + 3.2 * beat * env
    if math.sin(10 * JIMI758_PI * u) > -0.05 and u > 0.08 and u < 0.92 then beakOpen = true end
  elseif t < 6.6 then
    -- Act 3 [4.4-6.6s]: 经典弯月笑眼双翼上扬扑腾欢呼（对照 idx=54，收敛跳高保证顶边安全余量 + 深描边金星芒）
    local u = (t - 4.4) / 2.2
    local env = math.sin(JIMI758_PI * u) ^ 0.65
    local hop = math.abs(math.sin(2 * JIMI758_PI * u))
    local flap = math.sin(6 * JIMI758_PI * u)
    bodyY = 16 - 7.5 * hop * env
    bodySx = 1 - 0.04 * hop * env + 0.03 * (1 - hop) * env
    bodySy = 1 + 0.05 * hop * env - 0.03 * (1 - hop) * env
    bodyRot = -3.0 * math.sin(4 * JIMI758_PI * u) * env
    shadowSx = 1 - 0.16 * hop * env
    shadowSy = 1 - 0.12 * hop * env
    wingLRot = wingLRot + (-70.0 - 10.0 * flap) * env
    wingRRot = wingRRot + (70.0 + 10.0 * flap) * env
    capeRRot = (10.0 + 6.0 * hop) * env
    local hatLag = math.abs(math.sin(math.max(0, 2 * JIMI758_PI * u - 0.35)))
    hatY = -44 - 3.5 * hatLag * env
    hatRot = -10 + 5.5 * math.sin(4 * JIMI758_PI * u - 0.3) * env
    eyeMode = "eye_smile"
    beakOpen = (u > 0.12 and u < 0.88)
    sparkOn = true
    sparkScale = (0.72 + 0.36 * math.abs(math.sin(4 * JIMI758_PI * u))) * env
    sparkRot = 180 * u
    sparkDx = 5 * env
    sparkDy = -4 * hop * env
  elseif t < 8.0 then
    -- Act 4 [6.6-8.0s]: 震撼大揭秘（全睁亮黄绿大眼 + 双翼大张强调）
    local u = (t - 6.6) / 1.4
    local env = math.sin(JIMI758_PI * u) ^ 0.75
    bodyY = 16 - 4.5 * env
    bodySx = 1 + 0.035 * env
    bodySy = 1 + 0.035 * env
    bodyRot = 2.0 * env + 1.3 * math.sin(10 * JIMI758_PI * u) * env
    wingLRot = wingLRot + (-72.0 + 5.0 * math.sin(8 * JIMI758_PI * u)) * env
    wingRRot = wingRRot + (72.0 - 5.0 * math.sin(8 * JIMI758_PI * u)) * env
    capeRRot = 9.0 * env
    hatY = -44 - 2.6 * env
    hatRot = -10 - 3.5 * env
    eyeMode = "eye_wide"
    beakOpen = (u > 0.15 and u < 0.80)
  else
    -- Act 5 [8.0-10.0s]: 拆分两段——前段半睁斜视流汗吐槽(idx=19)，后段汗滴退去闭目低头沉思(idx=53)
    local u = (t - 8.0) / 2.0
    local env = math.sin(JIMI758_PI * u) ^ 0.85
    bodyY = 16 + 3.0 * env
    bodyRot = -2.6 * env + 0.8 * math.sin(14 * JIMI758_PI * u) * env
    faceY = -13 + 2.5 * env
    faceRot = 3.6 * env
    wingLRot = wingLRot + 6.0 * env
    wingRRot = wingRRot - 6.0 * env
    capeRRot = -3.5 * env
    hatRot = -10 - 3.2 * env
    if u < 0.58 then
      eyeMode = "eye_deadpan"
      if u > 0.06 and u < 0.56 then
        local su = (u - 0.06) / 0.50
        sweatOn = true
        sweatY = -13 + 17.5 * (su ^ 1.6)
        sweatSy = 1.0 + 0.16 * su
      end
    elseif u < 0.90 then
      eyeMode = "eye_think"
    else
      eyeMode = "eye_calm"
    end
  end

  local B = h.bones
  if B.shadow then pcall(j758_set_scale, B.shadow, shadowSx, shadowSy) end
  if B.body then
    pcall(j758_set_pos, B.body, bodyX * S, -bodyY * S)
    pcall(j758_set_scale, B.body, bodySx, bodySy)
    pcall(j758_set_rot, B.body, bodyRot)
  end
  -- 柔和近等比张翼（消除 v4 单轴 scaleY=0.64 压扁失真）
  if B.wingL then
    local openL = j758_clamp(math.abs(wingLRot - 11) / 70, 0, 1)
    pcall(j758_set_rot, B.wingL, wingLRot)
    pcall(j758_set_scale, B.wingL, 0.92 + 0.04 * openL, 0.90 + 0.05 * openL)
  end
  if B.wingR then
    local openR = j758_clamp(math.abs(wingRRot + 11) / 70, 0, 1)
    pcall(j758_set_rot, B.wingR, wingRRot)
    pcall(j758_set_scale, B.wingR, 0.92 + 0.04 * openR, 0.90 + 0.05 * openR)
  end
  if B.capeR then pcall(j758_set_rot, B.capeR, capeRRot) end
  if B.face then
    pcall(j758_set_pos, B.face, faceX * S, -faceY * S)
    pcall(j758_set_rot, B.face, faceRot)
  end
  if B.hat then
    pcall(j758_set_pos, B.hat, hatX * S, -hatY * S)
    pcall(j758_set_rot, B.hat, hatRot)
  end

  if jimi758_st.eye ~= eyeMode then
    for _, ek in ipairs({"eye_calm", "eye_deadpan", "eye_smile", "eye_wide", "eye_think"}) do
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
      pcall(j758_set_pos, B.fxSparkL, (-64 - sparkDx) * S, -(-42 + sparkDy) * S)
      pcall(j758_set_scale, B.fxSparkL, sparkScale, sparkScale)
      pcall(j758_set_rot, B.fxSparkL, sparkRot)
    end
    if B.fxSparkR then
      pcall(j758_set_pos, B.fxSparkR, (64 + sparkDx) * S, -(-44 + sparkDy) * S)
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
    pcall(j758_set_pos, B.fxSweat, 36 * S, -sweatY * S)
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
lua = lua.replaceAll(oldMark, 'v758_v7 / 星穹叽米官方前瞻官方素材重拟合动画上架商城');
leaf.field.payload = Buffer.from(lua, 'utf8');

// ── 9. 写盘与落盘硬断言 ──
const expectRecs = origRecCount + createdRecs.length;
const report = writeGil(g, outGil, {
  label: '758_v7 星穹叽米官方前瞻官方素材重拟合动画上架商城',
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

const luaOut = path.join(outDir, '758_v7_内嵌脚本.lua');
fs.writeFileSync(luaOut, findScriptLeaf(report.g2).buf);

const summary = {
  version: '758_v7',
  baseGil: '757_教程图文间距与提示图标.gil',
  baseSha256: sha(g.src),
  outGil: path.basename(outGil),
  outSha256: sha(report.g2.src),
  baseControls: origRecCount,
  addedControls: createdRecs.length,
  totalControls: report.recs,
  referenceSource: '《崩坏：星穹铁道》2.5前瞻特别节目(BV1ox4y1s71J) 朝左3/4紧凑竖梨形官方2D叽米实帧(idx=19/20/53/54/55) + 210b0b3dd2a4复核意见',
  jimiFitSummary: Object.fromEntries(Object.entries(fitted).map(([k, v]) => [k, { raw: v.rawCount, opt: v.optCount, coverage: v.optCov, overflow: v.overflow }])),
  jimiStageBones: boneOrder.length,
  jimiStageLeaves: stageLeafNames.static.length + stageLeafNames.fxSpark.length + stageLeafNames.fxSweat.length + Object.values(stageLeafNames.kf).reduce((s, a) => s + a.length, 0),
  jimiShelfIconLeaves: OFFICIAL_JIMI_ICON.length,
  jimiUnderIconLeaves: shopUnderJimiNames.length,
  jimiBagIconLeaves: OFFICIAL_JIMI_ICON.length,
  shopPrice: 5,
  animPeriodSec: 10.0,
  animActs: ['Act1_朝左3/4冷静开场与左翼单翅示意', 'Act2_播报讲解小喙连珠点头', 'Act3_弯月笑眼双翼扑腾欢呼', 'Act4_全睁黄绿大眼双翼大张揭秘', 'Act5_半睁斜视流汗吐槽转闭目沉思'],
  allOpaque255: true,
};
fs.writeFileSync(path.join(outDir, '758_v7_结构报告.json'), JSON.stringify(summary, null, 2) + '\n');
console.log('已成功构建 758_v7 存档:', outGil);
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
