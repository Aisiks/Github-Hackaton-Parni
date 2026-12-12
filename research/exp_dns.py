import sys; sys.path.insert(0,'pipeline')
from core import *
from run import DATA
d=load(DATA); o,s=d['outlets'],d['skus']; sh,_=clean(d['shipments'],s)
for cut,win in [(pd.Timestamp('2026-08-31'),3),(pd.Timestamp('2026-09-30'),2)]:
    old=pair_stats(sh[sh.date<=cut],cut).merge(s[['sku_id','min_pack']])
    post=sh[(sh.date>cut)&(sh.doc_type=='отгрузка')].groupby(['outlet_id','sku_id']).units.sum()
    old['after']=post.reindex(pd.MultiIndex.from_frame(old[['outlet_id','sku_id']])).fillna(0).values
    old['bad']=old.after/win*2>=old.min_pack   # sold >=1 pack per 2 months => wrongly flagged
    print('cut',cut.date())
    for th in [1.0,0.75,0.5,0.35,0.25]:
        for mm in [4,6]:
            m=(old.n_ship>=2)&(old.months>=mm)&(old.q*2<th*old.min_pack)
            print(f'  slow th={th} months>={mm}: n={m.sum():5d} precision={1-old[m].bad.mean():.3f}')
    for dd in [30,45,60,90]:
        m=(old.n_ship==1)&(old.since_days>dd); print(f'  one-ship >{dd}d: n={m.sum():5d} precision={1-old[m].bad.mean():.3f}')
