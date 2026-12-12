import sys; sys.path.insert(0,'/home/claude/work')
from feats import *
yv=val.units_per_month.values
# noise floor proxy: for stable long-standing pairs, how different are two consecutive 2-month averages (Jan-Feb vs Mar-Apr) in ln(1+x)?
M=net[(net>0).sum(1)>=10]
a=M[[c for c in M.columns if str(c) in ('2026-01','2026-02')]].mean(1); b=M[[c for c in M.columns if str(c) in ('2026-03','2026-04')]].mean(1)
d=np.abs(np.log1p(a)-np.log1p(b)); print('stable pairs: |ln diff| Jan-Feb vs Mar-Apr, median q', a.median(), 'mean abs', d.mean().round(3))
small=a<15; print('  for small pairs (<15/мес):',d[small].mean().round(3),' n',small.sum())
# val y distribution vs pack: share of y values that look like pack-lumpy
v=val.merge(s,on='sku_id'); v['packs']=v.units_per_month*2/v.min_pack
print('val: y*2/min_pack quantiles',v.packs.quantile([.1,.25,.5,.75,.9]).round(2).to_dict())
