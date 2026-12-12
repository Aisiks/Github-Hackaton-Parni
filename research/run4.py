import sys; sys.path.insert(0,'/home/claude/work')
from feats import *
pd.set_option('display.width',250); pd.set_option('display.max_columns',40)
stk=st[st.n_ship>=2].merge(o,on='outlet_id').merge(s[['sku_id','name','group']],on='sku_id')
# penetration (share outlets stocked) by type x group
pen=stk.groupby(['type','group']).outlet_id.nunique().unstack()/o.groupby('type').size().values[:,None]
print((stk.groupby(['type','group']).size().unstack().div(o.type.value_counts(),axis=0)/8).round(2))
# district effects per selected sku: median lq by district relative to sku x type
stk['res']=stk.lq-stk.groupby(['sku_id','type']).lq.transform('median')
d=stk.pivot_table(index='district',columns='sku_id',values='res',aggfunc='median')
print(d[['S10','S15','S24','S19','S20','S26','S34','S35','S40','S14','S31']].round(2))
print(stk.pivot_table(index='locality',columns='group',values='res',aggfunc='median').round(2))
# val residual: does val y / stocked median differ by district? (hidden locality signals)
v=val.merge(o,on='outlet_id')
