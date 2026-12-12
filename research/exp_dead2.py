import sys; sys.path.insert(0,'pipeline')
from core import *
from run import DATA
d=load(DATA); o,s=d['outlets'],d['skus']; sh,_=clean(d['shipments'],s)
cut=pd.Timestamp('2026-08-31')
old=pair_stats(sh[sh.date<=cut],cut).merge(s[['sku_id','min_pack','price_kzt']])
post=sh[(sh.date>cut)&(sh.doc_type=='отгрузка')].groupby(['outlet_id','sku_id']).units.sum()
old['after']=post.reindex(pd.MultiIndex.from_frame(old[['outlet_id','sku_id']])).fillna(0).values  # Sep-Nov, 3 months
old['after_packs_2m']=old.after/3*2/old.min_pack
def rep(mask,name):
    f=old[mask]
    print(f'{name:55s} n={len(f):5d}  потом за 2 мес продали ≥1 пачки: {(f.after_packs_2m>=1).mean():.2f}   ничего не заказали: {(f.after==0).mean():.2f}')
rep((old.n_ship>=2)&(old.since_days>70),'стартовое: >10 недель без отгрузки')
rep(old.n_ship.eq(1)&(old.since_days>45),'одна отгрузка и >45 дн. тишины')
rep(old.n_ship.eq(1)&(old.since_days>90),'одна отгрузка и >90 дн. тишины')
rep((old.n_ship>=2)&(old.q*2<old.min_pack)&(old.months>=4),'стоит ≥4 мес, темп <1 пачки за 2 мес')
rep((old.n_ship>=2)&(old.q*2<old.min_pack*0.75)&(old.months>=4),'стоит ≥4 мес, темп <0.75 пачки за 2 мес')
rep((old.n_ship>=2)&(old.q*2>=old.min_pack)&(old.months>=4),'КОНТРОЛЬ: темп ≥1 пачки за 2 мес')
