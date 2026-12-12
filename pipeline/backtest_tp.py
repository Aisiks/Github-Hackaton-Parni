"""Если бы ТП летом ставили по нашей шкале: модель на данных до 31.05, постановки ТП июнь–сентябрь в старые точки."""
import sys, json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from core import *
from run import DATA, SIGMA, ROOT
from scipy.stats import norm
d=load(DATA); o,s,val=d['outlets'],d['skus'],d['val_pairs']; sh,_=clean(d['shipments'],s)
cut=pd.Timestamp('2026-05-31')
shc=sh[sh.date<=cut]; stc=pair_stats(shc,cut)
M=Model(o,s,stc,shc).fit_stage2(val,val.units_per_month.values)
st=pair_stats(sh)
pos=sh[sh.doc_type=='отгрузка']
net=pos.groupby(['outlet_id','sku_id','m']).units.sum().unstack(fill_value=0); cols=list(net.columns)
amt=pos.groupby(['outlet_id','sku_id','m']).amount_kzt.sum().unstack(fill_value=0)
have_before=set(zip(stc.outlet_id,stc.sku_id))
oldo=set(o[o.new==0].outlet_id)
fm=st.set_index(['outlet_id','sku_id'])['first'].dt.to_period('M')
rows=[]
for (a,b),f_ in fm.items():
    if a not in oldo or (a,b) in have_before: continue
    if not (pd.Period('2026-06')<=f_<=pd.Period('2026-09')): continue
    i=cols.index(f_)
    rows.append((a,b,str(f_),float(amt.loc[(a,b)].iloc[i]),float(net.loc[(a,b)].iloc[i+1:i+3].sum()),float(amt.loc[(a,b)].iloc[i+1:i+3].sum())))
pl=pd.DataFrame(rows,columns=['outlet_id','sku_id','month','first_kzt','u2','kzt2']).merge(s[['sku_id','min_pack','price_kzt']])
f=M.features(pl[['outlet_id','sku_id']]); pl['pred']=np.clip(np.expm1(M.predict_log(f)),1e-3,None)
pl['p_ok']=norm.cdf((np.log(pl.pred)-np.log(pl.min_pack/2))/SIGMA)
pl['dead']=pl.u2<pl.min_pack
res={'n':len(pl),'dead_share_tp':round(pl.dead.mean(),3),'frozen_kzt_tp':round(pl[pl.dead].first_kzt.sum()),
     'sales2m_kzt_tp':round(pl.kzt2.sum())}
for th in [0.3,0.5,0.7]:
    ok=pl.p_ok>=th
    res[f'th{th}']={'kept_n':int(ok.sum()),'dead_share':round(pl[ok].dead.mean(),3),
       'frozen_avoided_kzt':round(pl[~ok & pl.dead].first_kzt.sum()),'frozen_avoided_share':round(pl[~ok & pl.dead].first_kzt.sum()/pl[pl.dead].first_kzt.sum(),3),
       'sales_kept_share':round(pl[ok].kzt2.sum()/pl.kzt2.sum(),3)}
res['note']='Модель обучена на отгрузках до 31.05.2026; постановки ТП июнь–сентябрь в старые точки; «умерла» = за 2 следующих месяца не продано ни одной мин. партии; заморожено = сумма первой отгрузки умерших постановок'
p=ROOT/'docs'/'metrics.json'; m=json.loads(p.read_text(encoding='utf-8')); m['tp_backtest']=json.loads(json.dumps(res,default=float)); p.write_text(json.dumps(m,ensure_ascii=False,indent=1),encoding='utf-8')
print(json.dumps(m['tp_backtest'],ensure_ascii=False,indent=1))
