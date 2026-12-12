import sys; sys.path.insert(0,'pipeline')
from core import *
from run import DATA, SIGMA
from scipy.stats import norm
from sklearn.model_selection import GroupKFold
d=load(DATA); o,s,val=d['outlets'],d['skus'],d['val_pairs']; sh,_=clean(d['shipments'],s); st=pair_stats(sh)
M=Model(o,s,st,sh); fv=M.features(val); y=val.units_per_month.values; ly=np.log1p(y); oof=np.zeros(len(fv))
for tr,te in GroupKFold(5).split(fv,ly,fv.outlet_id.values):
    M.train_stage2(fv.iloc[tr],ly[tr]); oof[te]=M.predict_log(fv.iloc[te])
pred=np.clip(np.expm1(oof),1e-3,None); mp=fv.min_pack.values
p_ok=norm.cdf((np.log(pred)-np.log(mp/2))/SIGMA)
dead=(y*2<mp)
print('val share dead',dead.mean().round(3))
for th in [0.05,0.1,0.15,0.25,0.4]:
    m=p_ok<th; print(f'p_ok<{th}: n={m.sum()} precision(dead)={dead[m].mean():.3f}')
for lo,hi in [(0,.25),(.25,.5),(.5,.75),(.75,.9),(.9,1.01)]:
    m=(p_ok>=lo)&(p_ok<hi); print(f'calib p_ok {lo}-{hi}: n={m.sum()} actual ok={1-dead[m].mean():.3f} mean p_ok={p_ok[m].mean():.3f}')
