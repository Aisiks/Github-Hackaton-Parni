import sys; sys.path.insert(0,'/home/claude/work')
from feats import *
import lightgbm as lgb
from sklearn.model_selection import GroupKFold
def prepX(f):
    X=f.drop(columns=['outlet_id','sku_id','opened_at','rep_id'])
    for c in X.columns:
        if X[c].dtype==object or str(X[c].dtype) in ('str','string'): X[c]=X[c].astype('category')
    return X
fv=feat(val); y=np.log1p(val.units_per_month.values); X=prepX(fv)
oof=np.zeros(len(X))
for tr,te in GroupKFold(5).split(X,y,fv.outlet_id):
    m=lgb.LGBMRegressor(n_estimators=600,learning_rate=0.03,num_leaves=15,min_child_samples=20,subsample=0.8,subsample_freq=1,colsample_bytree=0.8,objective='l1',verbose=-1,random_state=0)
    m.fit(X.iloc[tr],y[tr]); oof[te]=m.predict(X.iloc[te])
print('LGB on val (CV by outlet)',score(np.expm1(oof),val.units_per_month))
m.fit(X,y); print(pd.Series(m.feature_importances_,X.columns).sort_values(ascending=False).head(20))
for a in [0,0.5,1]:
  for b in [-0.4,-0.6,-0.8,-1.0]:
    p=fv.te_type.fillna(fv.te_sku)+a*fv.o_res.fillna(0)+b
    print(a,b,score(np.expm1(p),val.units_per_month)['mae_log'])
