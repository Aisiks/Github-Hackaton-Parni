import pandas as pd, numpy as np
D='/home/claude/case_src/xcelerate-metrix-case/data/'
o=pd.read_csv(D+'outlets.csv'); s=pd.read_csv(D+'skus.csv'); r=pd.read_csv(D+'reps.csv')
sh=pd.read_csv(D+'shipments.csv'); val=pd.read_csv(D+'val_pairs.csv'); test=pd.read_csv(D+'test_pairs.csv')
def clean(sh):
    sh=sh.drop_duplicates().copy()
    x=sh.merge(s[['sku_id','price_kzt','min_pack']],on='sku_id')
    imp=x.amount_kzt.abs()/(x.price_kzt*0.965)
    ratio=x.units.abs()/imp
    bad=(ratio>1.6)|(ratio<0.6)
    fixed=np.maximum(1,np.round(imp/x.min_pack))*x.min_pack*np.sign(x.units).replace(0,1)
    x['units_raw']=x.units
    x.loc[bad,'units']=fixed[bad]
    x['bad']=bad
    return x
HIST_END=pd.Timestamp('2026-11-29')
def build(x):
    x=x.copy(); x['date']=pd.to_datetime(x.date); x['m']=x.date.dt.to_period('M')
    net=x.groupby(['outlet_id','sku_id','m']).units.sum().unstack(fill_value=0).clip(lower=0)
    pos=x[x.doc_type=='отгрузка']
    st=pos.groupby(['outlet_id','sku_id']).agg(first=('date','min'),last=('date','max'),n_ship=('date','size'))
    st['units']=x.groupby(['outlet_id','sku_id']).units.sum().reindex(st.index).clip(lower=0)
    first=st['first']; months=(HIST_END.year-first.dt.year)*12+(HIST_END.month-first.dt.month)+1
    st['months']=months; st['q']=st.units/months.clip(lower=1)
    return net, st.reset_index()
def score(pred,y):
    y=np.asarray(y,float); p=np.clip(np.asarray(pred,float),0,None)
    le=np.mean(np.abs(np.log1p(p)-np.log1p(y))); m=y>0
    return dict(mae_log=round(le,4), x_err=round(float(np.exp(le)),3), wape=round(float(np.abs(p-y).sum()/y.sum()),3),
                in30=round(float((np.abs(p[m]-y[m])<=0.3*y[m]).mean()),3), ratio=round(float(p.sum()/y.sum()),2))
