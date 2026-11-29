"""将 1ba52f3384ae 的五张角色对照板转换为舞台原生矩形，输出 JSON。"""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BOARDS = ROOT / '758_星穹叽米动画上架商城/758_下一轮官方拟合提交/五姿态最新版_01额汗精修_v42'
BOTTOM = [525, 500, 500, 480, 505]
BG = [33, 29, 37]
SHADOW = [183, 157, 125]


def extract(file, bottom):
    key = '1ba52f3384ae:' + file.relative_to(ROOT).as_posix()
    expected = subprocess.check_output(['git', 'rev-parse', key], cwd=ROOT).strip().decode()
    raw = file.read_bytes()
    assert hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\0' + raw).hexdigest() == expected
    with Image.open(file) as board:
        panel = np.asarray(board.convert('RGB').crop((0, 48, board.width // 2, bottom)))
    mask = np.any(panel != BG, axis=2)
    # 对照板外缘可能带其它面板的边线。只取包含腹部、脚爪和阴影的连通分量。
    from collections import deque
    sy, sx = np.where(np.all(panel == SHADOW, axis=2))
    assert len(sy) > 100
    q = deque([(int(sy[-1]), int(sx[-1]))]); inside = np.zeros(mask.shape, bool)
    while q:
        y, x = q.popleft()
        if not (0 <= y < mask.shape[0] and 0 <= x < mask.shape[1]) or inside[y,x] or not mask[y,x]:
            continue
        inside[y,x] = True
        q.extend(((y-1,x),(y+1,x),(y,x-1),(y,x+1)))
    ys, xs = np.where(inside)
    assert len(xs) > 30000
    l, t, r, b = int(xs.min()), int(ys.min()), int(xs.max()+1), int(ys.max()+1)
    shadow = np.all(panel == SHADOW, axis=2) & inside
    # 用阴影最底部的中心轴对齐，避免脚爪或展翼宽度拉偏角色。
    sy, sx = np.where(shadow & (np.indices(shadow.shape)[0] > b-8))
    if not len(sx): sy,sx = np.where(shadow)
    pivot = (sx.min() + sx.max()) / 2
    rgba = np.dstack((panel, inside.astype('uint8')*255))[t:b,l:r]
    h = 80
    w = round((r-l)*h/(b-t))
    slim = np.asarray(Image.fromarray(rgba).resize((w,h),Image.Resampling.LANCZOS))
    # 保留边缘的透明度；仅忽略小于 1/8 覆盖的亚像素。
    rgb = Image.fromarray(slim[:,:,:3]).quantize(colors=32,dither=Image.Dither.NONE,method=Image.Quantize.MEDIANCUT)
    palette = np.array(rgb.getpalette()).reshape(-1,3)
    ids = np.asarray(rgb).astype(int)
    alpha = np.minimum(4, (slim[:,:,3].astype(int)+31)//64)
    keys = np.where(alpha, 1+ids*4+alpha-1, 0)
    active = {}; rects=[]
    for y,row in enumerate(keys):
        edges = np.r_[0,np.flatnonzero(row[1:] != row[:-1])+1,w]; nxt={}
        for x,end in zip(edges[:-1],edges[1:]):
            c=int(row[x]); key=(int(x),int(end),c)
            if not c: continue
            if key in active:
                rect=active[key]; rect[3]+=1
            else:
                col=(c-1)//4; a=[64,128,192,255][(c-1)%4]; color=(a<<24)|int.from_bytes(bytes(palette[col].astype('uint8')),'big')
                rect=[int(x),y,int(end-x),1,color]; rects.append(rect)
            nxt[key]=rect
        active=nxt
    return dict(id=file.name[:2],blob=expected,w=w,h=h,pivot=round((pivot-l)*w/(r-l),2),rects=rects)


if __name__ == '__main__':
    files=sorted(BOARDS.glob('*_B_千星图元.png'))
    assert [f.name[:2] for f in files]==['01','02','03','04','05']
    print(json.dumps([extract(f,b) for f,b in zip(files,BOTTOM)],separators=(',',':')))
