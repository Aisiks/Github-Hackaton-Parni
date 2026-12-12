import sys; sys.path.insert(0,'/home/claude/work')
from feats import *
pd.set_option('display.width',250); pd.set_option('display.max_columns',30)
# seasonality: per group, total units by month among pairs stocked all 12 months (stable panel)
full=net[(net>0).sum(1)>=11]
g=full.reset_index().merge(s[['sku_id','group']]).groupby('group')[cols if (cols:=list(net.columns)) else None].sum()
print((g.div(g.mean(1),axis=0)).round(2).to_string())
gs=full.reset_index().set_index('sku_id').drop(columns='outlet_id').groupby(level=0).sum()
idx=gs.div(gs.mean(1),axis=0).round(2)
idx.columns=[str(c) for c in idx.columns]
print(idx.join(s.set_index('sku_id').name).to_string())
