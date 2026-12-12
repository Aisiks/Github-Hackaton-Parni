import sys; sys.path.insert(0,'/home/claude/work')
from feats import *
import lightgbm as lgb
from sklearn.model_selection import GroupKFold
from sklearn.preprocessing import normalize
pd.set_option('display.width',250)
# kNN CF feature: outlet profile = log q vector (stocked>=2), cosine sim
P=L.copy()  # outlets x skus log1p(q) incl. single shipments; from feats (built on st all)
Pn=normalize(P.values)
S=Pn@Pn.T; np.fill_diagonal(S,0)
oid=list(P.index); oidx={k:i for i,k in enumerate(oid)}
stk=st[st.n_ship>=2]
Q=np.full(P.shape,np.nan)
for r in stk.itertuples(): Q[oidx[r.outlet_id],list(P.columns).index(r.sku_id)]=r.lq
skuidx={k:i for i,k in enumerate(P.columns)}
def knn_feat(p,K=30):
    out=[]; outw=[]
    for a,b in zip(p.outlet_id,p.sku_id):
        i=oidx[a]; j=skuidx[b]; col=Q[:,j]; m=~np.isnan(col); m[i]=False
        sims=S[i,m]; vals=col[m]
        if len(sims)==0: out.append(np.nan); outw.append(0); continue
        top=np.argsort(-sims)[:K]; w=np.clip(sims[top],1e-6,None)
        out.append(np.sum(w*vals[top])/w.sum()); outw.append(sims[top].mean())
    return np.array(out),np.array(outw)
def prepX(f):
    X=f.drop(columns=['outlet_id','sku_id','opened_at','rep_id'],errors='ignore')
    for c in X.columns:
        if X[c].dtype==object or str(X[c].dtype) in ('str','string'): X[c]=X[c].astype('category')
    return X
fv=feat(val); y=np.log1p(val.units_per_month.values)
fv['knn'],fv['knn_sim']=knn_feat(val)
yv=val.units_per_month.values
print('knn only (scaled):',[ (c,score(np.expm1(fv.knn+c),yv)['x_err']) for c in [-0.5,-0.7,-0.9]])
g=fv.group.astype(str)
for grp in sorted(g.unique()):
    m=g==grp
    a=score(np.expm1(fv.knn[m]-0.7),yv[m])['x_err']; b=score(np.expm1(fv.te_type[m].fillna(fv.te_sku[m])-0.7),yv[m])['x_err']
    print(f'{grp:25s} knn(похожие точки) {a}  vs тип точки {b}')
X=prepX(fv)
def cv(X,params,seeds=(0,1,2)):
    oof=np.zeros(len(X))
    for sd in seeds:
        for tr,te in GroupKFold(5).split(X,y,fv.outlet_id):
            m=lgb.LGBMRegressor(**params,random_state=sd,verbose=-1); m.fit(X.iloc[tr],y[tr]); oof[te]+=m.predict(X.iloc[te])/len(seeds)
    return oof
base=dict(n_estimators=700,learning_rate=0.03,num_leaves=15,min_child_samples=20,subsample=0.8,subsample_freq=1,colsample_bytree=0.7,objective='l1')
for nm,par in [('l1',base),('l2',{**base,'objective':'l2'}),('huber',{**base,'objective':'huber','alpha':0.9}),('l1_small',{**base,'num_leaves':7,'n_estimators':1000})]:
    oof=cv(X,par); print(nm,score(np.expm1(oof),yv))
np.save('/home/claude/work/oof_knn.npy',oof)
