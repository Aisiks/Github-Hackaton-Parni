import sys; sys.path.insert(0,'pipeline')
from core import *
from run import DATA
from sklearn.model_selection import GroupKFold
d=load(DATA); o,s,val=d['outlets'],d['skus'],d['val_pairs']; sh,_=clean(d['shipments'],s); st=pair_stats(sh)
M=Model(o,s,st); fv=M.features(val); y=val.units_per_month.values; ly=np.log1p(y); X=M.X2(fv); X['src']=0
# placements in-year: target = mean of months +1..+3 after first shipment (old outlets)
net=sh[sh.doc_type=='отгрузка'].groupby(['outlet_id','sku_id','m']).units.sum().unstack(fill_value=0); cols=list(net.columns)
fm=st.set_index(['outlet_id','sku_id'])['first'].dt.to_period('M'); oldo=set(o[o.new==0].outlet_id); rows=[]
for (a,b),f_ in fm.items():
    i=cols.index(f_)
    if 2<=i<=len(cols)-4 and a in oldo: rows.append((a,b,net.loc[(a,b)].iloc[i+1:i+4].mean()))
pl=pd.DataFrame(rows,columns=['outlet_id','sku_id','y'])
# NB: pair features for placements include the pair itself in stage1/MF (leak) — use as-is, flag src
fp=M.features(pl); Xp=M.X2(fp); Xp['src']=1; yp=np.log1p(pl.y.values)
print('placements',len(pl))
folds=list(GroupKFold(5).split(X,ly,fv.outlet_id))
P=M.PAR2
for w in [0.0,0.2,1.0]:
    oof=np.zeros(len(X))
    for tr,te in folds:
        Xt=pd.concat([X.iloc[tr],Xp]) if w>0 else X.iloc[tr]; yt=np.r_[ly[tr],yp] if w>0 else ly[tr]
        sw=np.r_[np.ones(len(tr)),np.full(len(Xp),w)] if w>0 else None
        for sd in (0,1,2): oof[te]+=lgb.LGBMRegressor(**P,random_state=sd).fit(Xt,yt,sample_weight=sw).predict(X.iloc[te])/3
    print('weight',w,score(np.expm1(oof),y))
