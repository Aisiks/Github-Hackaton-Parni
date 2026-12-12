import sys; sys.path.insert(0,'/home/claude/work')
from feats import *
import lightgbm as lgb
from sklearn.model_selection import GroupKFold
from run1 import prepX
# seasonal index per sku: mean(Jan,Feb)/annual mean on stable panel
full=net[(net>0).sum(1)>=11]; gs=full.groupby(level='sku_id').sum()
cols=list(net.columns); jf=[c for c in cols if c.month in (1,2)]
seas=(gs[jf].mean(1)/gs.mean(1)).rename('seas')
fv=feat(val).merge(seas.reset_index(),on='sku_id'); y=np.log1p(val.units_per_month.values)
for use in [0,1]:
    p=fv.te_type.fillna(fv.te_sku)+0.5*fv.o_res.fillna(0)-0.7+use*np.log(fv.seas)
    print('simple rule seas=',use,score(np.expm1(p),val.units_per_month))
# LGB: val only, +seas feature; and val + placements(target y23 seasonally adjusted) as extra training rows
pl=pd.read_csv('placements.csv')
def run(extra):
    X=prepX(fv); oof=np.zeros(len(X))
    if extra:
        fp=feat(pl).merge(seas.reset_index(),on='sku_id'); Xp=prepX(fp); yp=np.log1p(pl.y23.values)
        Xp['src']=1
    X['src']=0
    for tr,te in GroupKFold(5).split(X,y,fv.outlet_id):
        Xt,yt=X.iloc[tr],y[tr]
        if extra:
            Xt=pd.concat([Xt,Xp[Xt.columns]]); yt=np.r_[yt,yp]
            for c in X.columns:
                if str(X[c].dtype)=='category': Xt[c]=Xt[c].astype(pd.CategoricalDtype(X[c].cat.categories))
        m=lgb.LGBMRegressor(n_estimators=800,learning_rate=0.03,num_leaves=31,min_child_samples=20,subsample=0.8,subsample_freq=1,colsample_bytree=0.8,objective='l1',verbose=-1,random_state=0)
        m.fit(Xt,yt); oof[te]=m.predict(X.iloc[te])
    return oof
for e in [0,1]:
    oof=run(e); print('LGB extra placements=',e,score(np.expm1(oof),val.units_per_month))
    v=val.merge(s[['sku_id','group']]).merge(o[['outlet_id','type','opened_at']]); v['p']=np.expm1(oof)
    print(v.groupby('group').apply(lambda d: score(d.p,d.units_per_month)['x_err']).to_dict())
    print(v.groupby(v.opened_at.notna()).apply(lambda d: score(d.p,d.units_per_month)['x_err']).to_dict())
