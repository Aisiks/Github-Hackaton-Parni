import sys; sys.path.insert(0,'/home/claude/work')
from feats import *
import lightgbm as lgb
from sklearn.model_selection import GroupKFold, KFold
pd.set_option('display.width',250)
yv=val.units_per_month.values; y=np.log1p(yv)
stk=st[st.n_ship>=2].copy()
# stage-1 features: outlet attrs + sku + LOO outlet strength (computed vs type-sku median, leave-one-out)
stk=stk.merge(o[['outlet_id','type','district','locality','area_m2','checkouts','is_key_account','opened_at']],on='outlet_id').merge(s[['sku_id','group','price_kzt']],on='sku_id')
stk['cat0']=np.where(stk.is_key_account==1,'KA',stk.type)
med=stk.groupby(['sku_id','cat0']).lq.transform('median'); stk['res']=stk.lq-med
grp_sum=stk.groupby('outlet_id').res.transform('sum'); grp_n=stk.groupby('outlet_id').res.transform('count')
stk['o_loo']=(grp_sum-stk.res)/(grp_n-1).replace(0,np.nan)
gg=stk.groupby(['outlet_id','group']).res; stk['og_loo']=(gg.transform('sum')-stk.res)/(gg.transform('count')-1).replace(0,np.nan)
o_res_full=stk.groupby('outlet_id').res.agg(['sum','count'])
og_full=stk.groupby(['outlet_id','group']).res.agg(['sum','count'])
O2=o.set_index('outlet_id')
def s1feat(p,train=False):
    f=p[['outlet_id','sku_id']].merge(o[['outlet_id','type','district','locality','area_m2','checkouts','is_key_account','opened_at']],on='outlet_id').merge(s[['sku_id','group','price_kzt']],on='sku_id')
    if not train:
        f=f.join(o_res_full,on='outlet_id'); f['o_loo']=f['sum']/f['count']; f=f.drop(columns=['sum','count'])
        f=f.join(og_full,on=['outlet_id','group']); f['og_loo']=f['sum']/f['count']; f=f.drop(columns=['sum','count'])
    f['new']=f.opened_at.notna().astype(int)
    X=f[['type','district','locality','area_m2','checkouts','is_key_account','new','sku_id','group','price_kzt','o_loo','og_loo']].copy()
    for c in ['type','district','locality','sku_id','group']: X[c]=X[c].astype('category')
    return X
Xs=stk[['type','district','locality','area_m2','checkouts','is_key_account','sku_id','group','price_kzt','o_loo','og_loo']].copy()
Xs.insert(6,'new',stk.opened_at.notna().astype(int).values)
for c in ['type','district','locality','sku_id','group']: Xs[c]=Xs[c].astype('category')
m1=lgb.LGBMRegressor(n_estimators=1500,learning_rate=0.03,num_leaves=63,min_child_samples=30,subsample=0.8,subsample_freq=1,colsample_bytree=0.8,objective='l2',verbose=-1,random_state=0)
# quick holdout check of stage1
from sklearn.model_selection import GroupShuffleSplit
tr,te=next(GroupShuffleSplit(1,test_size=0.2,random_state=0).split(Xs,groups=stk.outlet_id))
m1.fit(Xs.iloc[tr],stk.lq.values[tr]); print('stage1 holdout MAE log',np.abs(m1.predict(Xs.iloc[te])-stk.lq.values[te]).mean())
m1.fit(Xs,stk.lq.values)
Xv=s1feat(val); 
for c in ['type','district','locality','sku_id','group']: Xv[c]=Xv[c].astype(pd.CategoricalDtype(Xs[c].cat.categories))
s1=m1.predict(Xv)
print('stage1 raw on val',score(np.expm1(s1),yv))
for c in [-0.5,-0.6,-0.7,-0.8]: print(' shift',c,score(np.expm1(s1+c),yv)['x_err'])
# stage-2: val model with s1 as feature (+ previous features)
fv=feat(val); fv['s1']=s1
def prepX(f):
    X=f.drop(columns=['outlet_id','sku_id','opened_at','rep_id'],errors='ignore')
    for c in X.columns:
        if X[c].dtype==object or str(X[c].dtype) in ('str','string'): X[c]=X[c].astype('category')
    return X
X=prepX(fv)
def cv(X,params,target,seeds=(0,1,2)):
    oof=np.zeros(len(X))
    for sd in seeds:
        for tr,te in GroupKFold(5).split(X,y,fv.outlet_id):
            m=lgb.LGBMRegressor(**params,random_state=sd,verbose=-1); m.fit(X.iloc[tr],target[tr]); oof[te]+=m.predict(X.iloc[te])/len(seeds)
    return oof
par=dict(n_estimators=700,learning_rate=0.03,num_leaves=15,min_child_samples=20,subsample=0.8,subsample_freq=1,colsample_bytree=0.7,objective='l2')
oof=cv(X,par,y); print('stage2 full feats',score(np.expm1(oof),yv))
# residual learning: target = y - s1, small feature set
Xr=X[['s1','group','type','sku_cat','district','locality','area_m2','new','o_res','og_res','te_type','price_kzt']]
oofr=cv(Xr,{**par,'n_estimators':400,'num_leaves':7},y-s1)+s1; print('stage2 residual',score(np.expm1(oofr),yv))
print('blend',score(np.expm1((oof+oofr)/2),yv))
np.save('/home/claude/work/s1_val.npy',s1)
