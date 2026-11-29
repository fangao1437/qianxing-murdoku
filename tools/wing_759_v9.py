"""从姿态审稿生成局部动作。图元在源网格上合成，边缘用预乘透明度采样。"""
import sys, json, math, re
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

source=json.loads(sys.stdin.buffer.read().decode('utf8'))
review=json.loads(Path(source['review']).read_text('utf-8-sig'))
X0=-48; W=176; H=90
Y,X=np.mgrid[:H,:W]; X=X+X0+.5; Y=Y+.5

def paint(rows):
    a=np.zeros((H,W),np.uint32)
    for x,y,w,h,c in rows: a[y:y+h,x-X0:x-X0+w]=c
    return a

def rgba(a):
    v=np.stack([(a>>s)&255 for s in (16,8,0,24)],-1).astype(float)/255
    v[:,:,:3]*=v[:,:,3:]; return v

def pack(v):
    v=np.clip(v,0,1); a=v[:,:,3]; rgb=v[:,:,:3]/np.maximum(a[:,:,None],1e-9)
    b=np.rint(255*np.dstack((rgb,a))).astype(np.uint32)
    return np.where(b[:,:,3],(b[:,:,3]<<24)|(b[:,:,0]<<16)|(b[:,:,1]<<8)|b[:,:,2],0)

def over(a,b): return a+b*(1-a[:,:,3:])
def mix(a,b,t): return (1-t)*a+t*b
def smooth(t): return t*t*(3-2*t)

def sample(im,x,y):
    x=x-X0-.5; y=y-.5; i=np.floor(x).astype(int); j=np.floor(y).astype(int); u=(x-i)[:,:,None]; v=(y-j)[:,:,None]
    i=np.clip(i,0,W-2); j=np.clip(j,0,H-2)
    return mix(mix(im[j,i],im[j,i+1],u),mix(im[j+1,i],im[j+1,i+1],u),v)

shoulder=np.array([16.,51.]); wrist=-36*.304
shapes=review['models04']['shapes']; paths=[]
for s in shapes:
    p=np.array([float(x) for x in re.findall(r'-?\d+(?:\.\d+)?',s['d'])]).reshape(-1,2)
    paths.append(((p-[228,154])*.304,s['color']))

def clip(poly,far):
    out=[]; a=poly[-1]; inside=lambda p:(p[0]<=wrist if far else p[0]>=wrist)
    for b in poly:
        if inside(a)!=inside(b): out.append(a+(b-a)*((wrist-a[0])/(b[0]-a[0])))
        if inside(b): out.append(b)
        a=b
    return np.array(out)

parts=[[(c,q) for p,c in paths if len(q:=clip(p,far))>=3] for far in (False,True)]

def basis(yaw,roll):
    a,b=np.radians([yaw,roll]); return np.array([[np.cos(b)*np.cos(a),-np.sin(b)],[np.sin(b)*np.cos(a),np.cos(b)]])

def rig(angles):
    root,distal,roll=angles
    return draw_wing(basis(root,roll),basis(distal,roll))

def draw_wing(near,far):
    hinge=shoulder+near[:,0]*wrist; layers=[]
    for i,(mat,org,offset) in enumerate([(near,shoulder,0),(far,hinge,wrist)]):
        img=Image.new('RGBA',(W*4,H*4)); d=ImageDraw.Draw(img)
        for c,p in parts[i]:
            xy=(((p-[offset,0])@mat.T+org-[X0,0])*4).round().astype(int)
            d.polygon([tuple(row) for row in xy],fill=c)
        arr=np.asarray(img.resize((W,H),Image.Resampling.BOX)).astype(float)/255; arr[:,:,:3]*=arr[:,:,3:]; layers.append(arr)
    return layers

rest32=paint(source['body']); rest=rgba(rest32); base32=rest32.copy(); roi=(X<16)&(X>=0)&(Y>=48)&(Y<72)
base32[roi]=paint(review['lift'])[roi]; body=rgba(base32)
frames=review['frames']; wings=[None]+[rgba(paint(f['frontWing'])) for f in frames[1:]]
keys=[rest,over(body,wings[1]),over(wings[2],body),over(wings[3],body),over(wings[4],body)]
angles=[np.array(frames[i]['anglesDegrees'],float) for i in (1,2,3)]

def warp(src,rot,scale,dest=shoulder):
    a=math.radians(rot); x=X-dest[0]; y=Y-dest[1]
    return sample(src,shoulder[0]+(x*math.cos(a)+y*math.sin(a))/scale,shoulder[1]+(-x*math.sin(a)+y*math.cos(a))/scale)

def turn(seg,t):
    t=smooth(t); angle=mix(angles[seg],angles[seg+1],t); near,far=rig(angle)
    # 在翼面转到侧面时让腕外羽片穿过身体层，翼根始终在后方。
    behind=over(body,over(far,near)); ahead=over(far,over(body,near)); weight=smooth(np.clip((angle[1]-70)/36,0,1))
    out=mix(behind,ahead,weight)
    # 栅格端点来自审定稿。投影已趋近端点时渐入审定稿的细羽纹和抗锯齿。
    if t<.12: out=mix(keys[seg+1],out,smooth(t/.12))
    if t>.88: out=mix(out,keys[seg+2],smooth((t-.88)/.12))
    return out

def pose(f):
    if f<=0 or f>=94:return rest
    if f<=15:
        t=smooth(f/15); pivot=mix(np.array([13.,57.]),shoulder,t)
        return over(mix(rest,body,t),warp(wings[1],-62*(1-t),.27+.73*t,pivot)*t)
    if f<=35:return turn(0,(f-15)/20)
    if f<=47:return turn(1,(f-35)/12)
    if f<=63:return keys[3]
    if f<=82:
        t=smooth((f-63)/19); a=np.array(frames[3]['projectedTips'][1][:2])-shoulder; b=np.array(frames[4]['projectedTip'][:2])-shoulder
        arc=math.degrees(math.atan2(b[1],b[0])-math.atan2(a[1],a[0])); ratio=np.linalg.norm(b)/np.linalg.norm(a)
        wing=mix(warp(wings[3],arc*t,ratio**t),warp(wings[4],arc*(t-1),ratio**(t-1)),smooth(t));return over(wing,body)
    t=smooth((f-82)/12); wing=warp(wings[4],22*t,1-.51*t,mix(shoulder,np.array([12.,57.]),t));return over(wing*(1-t),mix(body,rest,t))

def release_pose(f):
    if f <= 47: return pose(f)
    if f <= 76: return keys[3]
    if f >= 112: return pose(82 + f - 112)
    # 肩后近翼与腕外六羽使用同一个铰点。离喙时先转腕，肩部同时下降。
    t = (f - 76) / 36
    fan = smooth(min(t / .65, 1.0))
    drop = smooth(t)
    angle = [42 - 28*drop, 155 - 133*fan, -29 - 15*drop]
    near, far = rig(angle)
    physical = over(far, over(body, near))
    if t < .11:
        return mix(keys[3], physical, smooth(t / .11))
    if t <= .55: return physical
    # 将展开的主羽尖沿肩外弧线带回 K5；两种羽形先对齐尖端再交接。
    root_mat = basis(angle[0], angle[2]); tip_mat = basis(angle[1], angle[2])
    flat_tip = np.array(frames[1]['projectedTips'][1][:2]) - shoulder
    tip_vec = root_mat[:,0]*wrist + tip_mat @ (flat_tip - [wrist, 0])
    end_vec = np.array(frames[4]['projectedTip'][:2]) - shoulder
    fold_t = smooth((t - .55) / .45)
    theta = math.degrees(math.atan2(end_vec[1], end_vec[0]) - math.atan2(tip_vec[1], tip_vec[0]))
    theta = (theta + 180) % 360 - 180
    ratio = np.linalg.norm(end_vec) / np.linalg.norm(tip_vec)
    rot, scale = theta * fold_t, ratio ** fold_t
    front = warp(far, rot, scale)
    tucked = warp(wings[4], rot - theta, scale / ratio)
    return over(mix(front, tucked, fold_t), over(body, warp(near, rot, scale)*(1-fold_t)))

new_return = source.get('releaseFan', False)
render, end, hold, tuck = (release_pose,124,76,112) if new_return else (pose,94,63,82)
checkpoints = [(0,0),(15,1),(35,2),(47,3),(hold,3),(tuck,4),(end,0)]
if source.get('wholeLift'):
    # 将静止翼、腹侧翼和遮喙翼配准到同一纵向截面坐标。每个高度的
    # 羽面和羽纹随截面一起走，既不绕肩自转，也不将两个错位的轮廓直接淡化。
    resting_wing = np.where((rest32 != base32)[:,:,None], rest, 0.)
    def profile(wing):
        yy, xx = np.nonzero(wing[:,:,3] > .015)
        lo, hi = yy.min(), yy.max()+1
        rows = np.unique(yy)
        sides = np.array([(xx[yy==r].min()+X0, xx[yy==r].max()+X0+1) for r in rows])
        return lo, hi, rows+.5, sides

    shapes = [resting_wing, wings[4], wings[3]]
    bands = [profile(wing) for wing in shapes]
    def travel(i, j, t, fan=0.):
        if t <= 0: return [rest, keys[4], keys[3]][i]
        if t >= 1: return [rest, keys[4], keys[3]][j]
        a, b = bands[i], bands[j]
        top, bottom = mix(np.array(a[:2]), np.array(b[:2]), t)
        height = (Y-top)/(bottom-top)
        coords, edges = [], []
        for lo, hi, rows, sides in (a,b):
            sy = lo+(hi-lo)*height
            coords.append(sy)
            edges.append(np.array([np.interp(sy, rows, s) for s in sides.T]))
        l,r = mix(edges[0], edges[1], t)
        l = l-fan*np.sin(np.pi*np.clip(height,0,1))
        u = (X-l)/np.maximum(r-l,.01)
        layers = [sample(shapes[k], el+u*(er-el), sy) for k,(el,er),sy in zip((i,j),edges,coords)]
        upper = mix(*layers,t)
        # 在原静止翼外缘保留原底图的透明叠色，平滑交还给静止画面。
        result = over(upper,body)
        weight = (1-t if i==0 else t if j==0 else 0.)
        return np.clip(result + weight*(rest-over(resting_wing,body)),0,1)

    def whole_lift(f):
        if f<=14: return travel(0,1,smooth(f/14))
        if f<=47: return travel(1,2,smooth((f-14)/33))
        if f<=77: return keys[3]
        if f<=109:
            t=smooth((f-77)/32)
            return travel(2,1,t,2.4*math.sin(math.pi*t))
        return travel(1,0,smooth((f-109)/16))
    render, end, hold, tuck = whole_lift, 125, 77, 109
    checkpoints = [(0,0),(14,4),(47,3),(77,3),(109,4),(125,0)]
if source.get('unifiedRig'):
    board=json.loads(Path(source['board']).read_text('utf-8-sig'))
    body=rgba(paint(board['body']))
    # 肩朝向、腕外朝向、屏幕转角。K2/K4 直接采用审稿06铰链角度。
    # 回落保持 K4 的腕折角，以肩为轴带同一片翼面转向腹侧。
    times=np.array([0,14,32,46,76,88,102,117,131,145,160])
    knots=np.array([angles[0], [38,50,12], [46,149,-17], angles[2], angles[2],
                    [42,155,3], [42,155,65], [42,155,114],
                    [47,103,70], [24,38,-12], angles[0]])
    # 单调 Hermite 插值。相邻区间同向时共享速度，反向及停留时速度为零。
    rates=np.diff(knots,axis=0)/np.diff(times)[:,None]
    slopes=np.zeros_like(knots,dtype=float)
    for i in range(1,len(times)-1):
        a,b=rates[i-1:i+1]; moving=a*b>0
        slopes[i,moving]=2*a[moving]*b[moving]/(a[moving]+b[moving])
    def lower_spread(f):
        # 在两个审定投影之间逐顶点移动。纵向先离喙，横向稍晚展平，
        # 全段共用肩点与腕缝，主羽尖在两个方向都不越过终点。
        t=(f-76)/(160-76)
        down=smooth(min(t/.80,1.0))
        spread=smooth(max((t-.12)/.88,0.0))
        weights=np.array([[spread],[down]])
        root,distal,roll=angles[2]
        open_root,open_distal,open_roll=angles[0]
        near,far=draw_wing(mix(basis(root,roll),basis(open_root,open_roll),weights),
                           mix(basis(distal,roll),basis(open_distal,open_roll),weights))
        rear=over(body,over(far,near)); ahead=over(far,over(body,near))
        # 腕外羽面经过侧视窄边时交回身体后层。
        return mix(ahead,rear,smooth(np.clip((spread-.35)/.30,0,1)))

    def articulated(f):
        if source.get('lowerSpread') and f>76:
            return lower_spread(f)
        i=min(np.searchsorted(times,f,side='right')-1,len(times)-2)
        dt=times[i+1]-times[i]; t=(f-times[i])/dt
        joints=mix(knots[i],knots[i+1],smooth(t))+dt*t*(1-t)*((1-t)*slopes[i]-t*slopes[i+1])
        near,far=rig(joints)
        # 只在腕外羽面经过侧面时交接遮挡，近翼始终连在肩后。
        rear=over(body,over(far,near)); ahead=over(far,over(body,near))
        return mix(rear,ahead,smooth(np.clip((joints[1]-70)/40,0,1)))
    images=[pack(articulated(f)) for f in range(times[-1]+1)]
    assert np.array_equal(images[0],images[-1])
    assert all(np.array_equal(im,images[46]) for im in images[46:77])
    assert images[46][39,27-X0]!=pack(body)[39,27-X0], '遮喙翼没有盖到审稿标记点'
    if source.get('sideCycle'):
        # 收翼时横向逐渐缩短，外羽下移；腕缝和肩点随同一变换保持连接。
        # 最后几格只在翼面已贴近身侧时交给商城的原静止翼。
        def side_transition(amount):
            if amount <= 0: return images[0]
            if amount >= 1: return rest32
            t=smooth(amount)
            mat=np.array([[1-.81*t,0],[-.42*t,1-.48*t]])
            near,far=draw_wing(mat,mat)
            moving=over(body,over(far,near))
            settle=smooth(np.clip((t-.65)/.35,0,1))
            return pack(mix(moving,rest,settle))
        opening=[side_transition(1-f/24) for f in range(24)]
        baked_flap=source.get('bakedFlap',False)
        close_frames=18 if baked_flap else 32
        closing=[side_transition(f/close_frames) for f in range(1,close_frames+1)]
        images=opening+images+closing
        if baked_flap:
            # 以身侧为起落点，小幅复用同一肩点和六羽，只舒展约半程。
            flap=[side_transition(1-.50*math.sin(math.pi*f/30)**2) for f in range(1,31)]
            images+=flap
            assert np.array_equal(flap[-1],rest32)
            assert np.count_nonzero(((flap[14]>>24)>127)!=((rest32>>24)>127))>=30
        assert np.array_equal(images[0],rest32) and np.array_equal(images[-1],rest32)
    if source.get('framesFile'): np.save(source['framesFile'],images)
elif source.get('board'):
    board=json.loads(Path(source['board']).read_text('utf-8-sig'))
    body=rgba(paint(board['body']))
    poses=board['poses']; lift_checks=board['primaryFeatherCheck']
    names=['K2','A1','K3′','K4′','K4′','B1','B2','K5','C1','C2','K2']
    times=[0,14,32,46,76,88,102,117,131,145,160]
    wing={k:rgba(paint(p['wing'])) for k,p in poses.items()}
    def composite(k):
        return over(wing[k],body) if poses[k]['layer']=='前' else over(body,wing[k])
    def controls(k):
        if k in lift_checks:
            c=lift_checks[k];return np.array(c['sourceWristMappedXY']),np.array(c['mainTipXY'])
        a=wing[k][:,:,3]>.6; dist=(X-16)**2+(Y-51)**2
        # 取羽端最外侧数格的质心，避免孤立边缘像素造成轨迹漂移。
        tip=a & (dist>=np.percentile(dist[a],97));return shoulder,np.array([X[tip].mean(),Y[tip].mean()])
    bind=np.clip((np.hypot(X-16,Y-51)-3)/6,0,1);bind=smooth(bind)
    def between(a,b,t):
        wa,pa=controls(a);wb,pb=controls(b);va=pa-wa;vb=pb-wb
        aa,ab=np.arctan2(va[1],va[0]),np.arctan2(vb[1],vb[0]); delta=(ab-aa+np.pi)%(2*np.pi)-np.pi
        pivot=mix(wa,wb,t);angle=aa+delta*t;length=mix(np.linalg.norm(va),np.linalg.norm(vb),t)
        if a in lift_checks and b in lift_checks: assert -length*np.sin(angle)>0
        def registered(k,w,v,rot):
            co,si=np.cos(rot),np.sin(rot);dx=X-pivot[0];dy=Y-pivot[1];s=1.0
            sx=w[0]+s*(co*dx+si*dy);sy=w[1]+s*(-si*dx+co*dy)
            return sample(wing[k],mix(X,sx,bind),mix(Y,sy,bind))
        layer=mix(registered(a,wa,va,delta*t),registered(b,wb,vb,delta*(t-1)),t)
        front=mix(float(poses[a]['layer']=='前'),float(poses[b]['layer']=='前'),smooth(t))
        return mix(over(body,layer),over(layer,body),front)
    if source.get('referenceMotion'):
        # 中间姿态全部保留，避免 K2、K4′、K5 之间直接跳形。
        # naturalMotion 还会让前后层切换沿同一片连续翼面完成。
        if source.get('naturalMotion'):
            names=['K2','A1','K3′','K4′','K4′','B1','B2','K5','C1','C2','K2']
            times=[0,14,32,46,76,88,102,117,131,145,160]
        else:
            names=['K2','K3′','K4′','K4′','K5','K2']
            times=[0,32,46,76,117,160]
        def projected(k, width):
            # 以肩点为原点做横向缩短。三格以内完全固定，之后连续过渡。
            sx=shoulder[0]+(X-shoulder[0])/width
            return sample(wing[k],mix(X,sx,bind),Y)
        def edge_turn(a,b,t):
            # 最窄处交接前后羽纹，避免两个分离的翼尖同时出现。
            weight=smooth(np.clip((t-.40)/.20,0,1))
            first=1-.84*smooth(min(1,2*t))
            second=.16+.84*smooth(max(0,2*t-1))
            p,q=projected(a,first),projected(b,second)
            p=over(p,body) if poses[a]['layer']=='前' else over(body,p)
            q=over(q,body) if poses[b]['layer']=='前' else over(body,q)
            return mix(p,q,weight)
        # 前翼沿身体高度配准。让轮廓、羽纹共享截面坐标，保持单一翼缘。
        def envelope(k):
            yy,xx=np.where(wing[k][:,:,3]>.008)
            rows=np.unique(yy)
            return rows+.5,np.array([[xx[yy==r].min()+X0,xx[yy==r].max()+X0+1] for r in rows])
        profiles={k:envelope(k) for k in set(names)}
        def natural_between(a,b,t):
            t=smooth(t)
            ra,ea=profiles[a]; rb,eb=profiles[b]
            top=mix(ra[0]-.5,rb[0]-.5,t); bot=mix(ra[-1]+.5,rb[-1]+.5,t)
            h=(Y-top)/(bot-top); coords=[]; edges=[]
            for rows,sides in ((ra,ea),(rb,eb)):
                sy=rows[0]-.5+h*(rows[-1]-rows[0]+1)
                coords.append(sy);edges.append([np.interp(sy,rows,s) for s in sides.T])
            left,right=mix(np.array(edges[0]),np.array(edges[1]),t)
            u=(X-left)/np.maximum(right-left,.01)
            layers=[sample(wing[k],mix(X,l+u*(r-l),bind),mix(Y,sy,bind)) for k,(l,r),sy in zip((a,b),edges,coords)]
            layer=mix(*layers,t)
            return over(layer,body) if poses[a]['layer']=='前' else over(body,layer)

        def between(a,b,t):
            if poses[a]['layer']==poses[b]['layer']:
                return natural_between(a,b,t)
            if not source.get('naturalMotion'):
                return edge_turn(a,b,t)
            raw_t=t
            t=smooth(t)
            wa,pa=controls(a); wb,pb=controls(b)
            va=pa-wa; vb=pb-wb
            aa,ab=np.arctan2(va[1],va[0]),np.arctan2(vb[1],vb[0])
            delta=(ab-aa+np.pi)%(2*np.pi)-np.pi
            pivot=mix(wa,wb,t)
            def registered(k,w,rot):
                co,si=np.cos(rot),np.sin(rot);dx=X-pivot[0];dy=Y-pivot[1]
                sx=w[0]+(co*dx+si*dy); sy=w[1]+(-si*dx+co*dy)
                return sample(wing[k],mix(X,sx,bind),mix(Y,sy,bind))
            layer=mix(registered(a,wa,delta*t),registered(b,wb,delta*(t-1)),t)
            back=over(body,layer); front=over(layer,body)
            depth=smooth(np.clip((raw_t-.58)/.24,0,1))
            front_weight=depth if poses[b]['layer']=='前' else 1-depth
            return mix(back,front,front_weight)

    images=[]
    for f in range(times[-1]+1):
        i=min(np.searchsorted(times,f,side='right')-1,len(times)-2);a,b=names[i:i+2]
        t=(f-times[i])/(times[i+1]-times[i]);v=composite(a) if t==0 or a==b else composite(b) if t==1 else between(a,b,t)
        images.append(pack(v))
    for f,k in zip(times,names): assert np.array_equal(images[f],pack(composite(k)))
    assert np.array_equal(images[0],images[-1]) and wing['K4′'][39,27-X0,3]>.99
    if source.get('framesFile'): np.save(source['framesFile'],images)
else:
    images=[pack(render(f)) for f in range(end+1)]
    assert all(np.array_equal(im,images[47]) for im in images[47:hold+1])
    for f,k in checkpoints: assert np.array_equal(images[f],pack(keys[k])),(f,k)
changed=np.any(np.stack(images)!=rest32,axis=0); mask=changed.copy(); off=[]
for idx,(x,y,w,h,c) in enumerate(source['body']):
    sl=np.s_[y:y+h,x-X0:x-X0+w];
    if changed[sl].any() or idx in source['foldIndices']:mask[sl]=True;off.append(idx)
# 对未被移走的底图只绘制变化区域。整枚移走的图元都纳入补画。
base=rest32.copy();base[mask]=0

def rectangles(a):
    active={};result=[]
    for y,row in enumerate(a):
        splits=np.flatnonzero(np.r_[True,row[1:]!=row[:-1],True]); nextrow={}
        for l,r in zip(splits[:-1],splits[1:]):
            c=int(row[l]);
            if not c: continue
            key=int(l),int(r),c; rect=active.get(key)
            if rect is None: rect=[int(l)+X0,y,int(r-l),0,c];result.append(rect)
            rect[3]+=1;nextrow[key]=rect
        active=nextrow
    return result
records=[];peak=0;maxdelta=0
for i,image in enumerate(images):
    rows=rectangles(np.where(mask,image,0)); composed=paint(rows)|base;assert np.array_equal(composed,image);records.append(rows);peak=max(peak,len(rows))
    if i:maxdelta=max(maxdelta,int(np.count_nonzero(((image>>24)>127)!=((images[i-1]>>24)>127))))
print(json.dumps(dict(off=off,frames=records,peak=peak,maxSilhouetteDelta=maxdelta),separators=(',',':')))
