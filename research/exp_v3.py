import sys; sys.path.insert(0,'/home/claude/work')
from feats import *
import lightgbm as lgb
from sklearn.model_selection import GroupKFold
yv=val.units_per_month.values; y=np.log1p(yv)
stk=st[st.n_ship>=2].merge(o[['outlet_id','is_key_account','type','district']],on='outlet_id')
stk['cat0']=np.where(stk.is_key_account==1,'KA',stk.type)
stk['res']=stk.lq-stk.groupby(['sku_id','cat0']).lq.transform('median')
oids=list(o.outlet_id); sids=list(s.sku_id); oi={k:i for i,k in enumerate(oids)}; si={k:i for i,k in enumerate(sids)}
I=stk.outlet_id.map(oi).values; J=stk.sku_id.map(si).values; R=stk.res.values
def als(k,lam,iters=25,seed=0):
    rng=np.random.default_rng(seed); U=rng.normal(0,.1,(len(oids),k)); V=rng.normal(0,.1,(len(sids),k))
    bu=np.zeros(len(oids))
    byo=[np.where(I==i)[0] for i in range(len(oids))]; bys=[np.where(J==j)[0] for j in range(len(sids))]
    for _ in range(iters):
        for i,idx in enumerate(byo):
            if len(idx)==0: U[i]=0; bu[i]=0; continue
            Vi=np.c_[V[J[idx]],np.ones(len(idx))]; A=Vi.T@Vi+lam*np.eye(k+1); x=np.linalg.solve(A,Vi.T@R[idx]); U[i]=x[:k]; bu[i]=x[k]
        for j,idx in enumerate(bys):
            Ui=U[I[idx]]; A=Ui.T@Ui+lam*np.eye(k); V[j]=np.linalg.solve(A,Ui.T@(R[idx]-bu[I[idx]]))
    return U,V,bu
fv=feat(val); s1=np.load('/home/claude/work/s1_val.npy'); fv['s1']=s1
vi=fv.outlet_id.map(oi).values; vj=fv.sku_id.map(si).values
def prepX(f):
    X=f.drop(columns=['outlet_id','sku_id','opened_at','rep_id'],errors='ignore')
    for c in X.columns:
        if X[c].dtype==object or str(X[c].dtype) in ('str','string'): X[c]=X[c].astype('category')
    return X
def cv(X,params,target,seeds=(0,1,2)):
    oof=np.zeros(len(X))
    for sd in seeds:
        for tr,te in GroupKFold(5).split(X,y,fv.outlet_id):
            m=lgb.LGBMRegressor(**params,random_state=sd,verbose=-1); m.fit(X.iloc[tr],target[tr]); oof[te]+=m.predict(X.iloc[te])/len(seeds)
    return oof
par=dict(n_estimators=700,learning_rate=0.03,num_leaves=15,min_child_samples=20,subsample=0.8,subsample_freq=1,colsample_bytree=0.7,objective='l2')
te_base=fv.te_type.fillna(fv.te_sku).values
for k,lam in [(3,5),(5,5),(5,15),(8,15)]:
    U,V,bu=als(k,lam)
    mf=np.einsum('ij,ij->i',U[vi],V[vj])+bu[vi]
    r=score(np.expm1(te_base+mf-0.7),yv)['x_err']
    fv2=fv.copy(); fv2['mf']=mf; fv2['mf_int']=np.einsum('ij,ij->i',U[vi],V[vj])
    oof=cv(prepX(fv2),par,y)
    print(f'k={k} lam={lam}: rule+MF {r} | LGB+MF {score(np.expm1(oof),yv)}')
