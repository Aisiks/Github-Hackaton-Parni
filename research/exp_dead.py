import sys; sys.path.insert(0,'pipeline')
from core import *
from run import DATA
d=load(DATA); o,s=d['outlets'],d['skus']; sh,_=clean(d['shipments'],s)
pos=sh[sh.doc_type=='отгрузка']
net=pos.groupby(['outlet_id','sku_id','m']).units.sum().unstack(fill_value=0)
cols=list(net.columns)
# per pair: longest gap in months, number of active months, pattern
act=(net>0)
n_act=act.sum(1)
# for pairs with >=2 shipments: months active pattern after first
def runs(row):
    a=row.values; f=np.argmax(a); seq=a[f:]
    # max consecutive zeros inside
    mz=0;c=0
    for x in seq:
        c=c+1 if not x else 0; mz=max(mz,c)
    return mz
mz=act.apply(runs,axis=1)
print('max internal zero-run (months) distribution for pairs with >=3 active months:')
print(mz[n_act>=3].value_counts().sort_index())
# per pair monthly units CV: are shipments lumpy? units per shipment / q
st=pair_stats(sh)
x=st[st.n_ship>=2].merge(s[['sku_id','min_pack','group']])
x['packs_per_month']=x.q/x.min_pack
print(x.groupby(pd.cut(x.packs_per_month,[0,.25,.5,1,2,5,1e9]),observed=True).agg(n=('q','size'),gap=('gap_days','median')))
# returns: are returns concentrated on dead pairs?
ret=sh[sh.doc_type=='возврат'].groupby(['outlet_id','sku_id']).units.sum()
x=x.set_index(['outlet_id','sku_id']); x['ret']=ret.reindex(x.index).fillna(0); x=x.reset_index()
x['ret_share']=-x.ret/(x.units-x.ret).clip(lower=1)
print('pairs with returns',(x.ret<0).sum()); print(x[x.ret<0].packs_per_month.describe())
print('since_days by packs/month bucket');print(x.groupby(pd.cut(x.packs_per_month,[0,.25,.5,1,2,1e9]),observed=True).since_days.median())
