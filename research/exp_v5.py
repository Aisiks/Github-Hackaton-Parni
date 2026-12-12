import sys; sys.path.insert(0,'pipeline')
from core import *
from run import DATA
from sklearn.model_selection import GroupKFold
d=load(DATA); o,s,val=d['outlets'],d['skus'],d['val_pairs']; sh,_=clean(d['shipments'],s); st=pair_stats(sh)
M=Model(o,s,st); fv=M.features(val); y=val.units_per_month.values; ly=np.log1p(y); X=M.X2(fv); g=fv.outlet_id.values
folds=list(GroupKFold(5).split(X,ly,g))
def cv(par,seeds=(0,1,2),cols=None):
    oof=np.zeros(len(X)); XX=X if cols is None else X[cols]
    for tr,te in folds:
        for sd in seeds: oof[te]+=lgb.LGBMRegressor(**par,random_state=sd).fit(XX.iloc[tr],ly[tr]).predict(XX.iloc[te])/len(seeds)
    return oof
P=M.PAR2
rule=np.zeros(len(X))
for tr,te in folds:
    r=ly[tr]-fv.base_rule.values[tr]; bg=pd.Series(r).groupby(fv.group.values[tr]).median(); r2=r-fv.group.iloc[tr].map(bg).values
    bt=pd.Series(r2).groupby(fv.cat0.values[tr]).median()
    rule[te]=fv.base_rule.values[te]+fv.group.iloc[te].map(bg).fillna(0).values+fv.cat0.iloc[te].map(bt).fillna(0).values
base=cv(P); print('base',score(np.expm1(base),y)['x_err'])
for w in [0.1,0.2,0.3]: print('blend rule',w,score(np.expm1((1-w)*base+w*rule),y)['x_err'])
l1=cv({**P,'objective':'l1'}); print('l1',score(np.expm1(l1),y)['x_err'],' avg l1+l2',score(np.expm1((l1+base)/2),y)['x_err'])
slow=cv({**P,'n_estimators':1500,'learning_rate':0.015}); print('slow',score(np.expm1(slow),y)['x_err'])
reg=cv({**P,'reg_lambda':5,'min_child_samples':40}); print('reg',score(np.expm1(reg),y)['x_err'])
deep=cv({**P,'num_leaves':31,'max_depth':6}); print('deep',score(np.expm1(deep),y)['x_err'])
ens=(base+l1+slow+reg)/4; print('ens4',score(np.expm1(ens),y)['x_err'])
for w in [0.1,0.2]: print('ens4+rule',w,score(np.expm1((1-w)*ens+w*rule),y)['x_err'])
