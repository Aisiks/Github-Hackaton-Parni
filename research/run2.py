import sys; sys.path.insert(0,'/home/claude/work')
from feats import *
pd.set_option('display.width',250)
M=net.copy(); cols=list(M.columns)
first_m=st.set_index(['outlet_id','sku_id'])['first'].dt.to_period('M')
oo=o.set_index('outlet_id')
rows=[]
for (oid,sid),fm in first_m.items():
    i=cols.index(fm)
    if i<2 or i+2>=len(cols): continue   # need old enough + 2 months after
    if pd.notna(oo.loc[oid,'opened_at']): continue
    rows.append((oid,sid,str(fm),M.loc[(oid,sid)].iloc[i],M.loc[(oid,sid)].iloc[i+1:i+3].mean(), M.loc[(oid,sid)].iloc[i+1:].mean()))
pl=pd.DataFrame(rows,columns=['outlet_id','sku_id','fm','m0','y23','post'])
print('mid-year placements (old outlets):',len(pl)); print(pl.fm.value_counts().sort_index())
print(pl.y23.describe(percentiles=[.1,.25,.5,.75,.9]))
print('zero y23 share',(pl.y23==0).mean())
# compare with long-standing pairs q and val
lon=st[(st['first']<'2026-01-01')]
print('long-standing q median',lon.q.median(),' val median',val.units_per_month.median(),' placement y23 median',pl.y23.median())
# within same sku x type: ratio
pl2=pl.merge(o[['outlet_id','type']]).merge(s[['sku_id','group']])
lon2=lon.merge(o[['outlet_id','type']])
a=pl2.groupby(['sku_id','type']).y23.median(); b=lon2.groupby(['sku_id','type']).q.median()
v2=val.merge(o[['outlet_id','type']]); c=v2.groupby(['sku_id','type']).units_per_month.median()
j=pd.concat([a.rename('place'),b.rename('stocked'),c.rename('val')],axis=1).dropna()
print('median log ratio place/stocked',np.median(np.log1p(j.place)-np.log1p(j.stocked)),' val/stocked',np.median(np.log1p(j.val)-np.log1p(j.stocked)),' val/place',np.median(np.log1p(j.val)-np.log1p(j.place)))
pl.to_csv('placements.csv',index=False)
# pairs with exactly 1 shipment and never again: dead placements
one=st[st.n_ship==1]; print('single-shipment pairs',len(one)); print(one['first'].dt.to_period('M').value_counts().sort_index())
