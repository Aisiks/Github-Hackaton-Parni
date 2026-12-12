import sys; sys.path.insert(0,'/home/claude/work')
from prep import *
x=clean(sh); net,st=build(x)
months=list(net.columns)
# per-pair robust monthly rate: average over months since first ship (exclude first month)
st['lq']=np.log1p(st.q)
# outlet profile
op=st.groupby('outlet_id').agg(o_tot=('q','sum'),o_nsku=('sku_id','size'))
gq=st.merge(s[['sku_id','group']]).pivot_table(index='outlet_id',columns='group',values='q',aggfunc='sum',fill_value=0)
gs=gq.div(gq.sum(1),axis=0).add_prefix('sh_')
# sku-level presence share per outlet: which skus stocked (binary matrix)
B=st.pivot_table(index='outlet_id',columns='sku_id',values='q',fill_value=0)
B=B.reindex(o.outlet_id,fill_value=0)
L=np.log1p(B)
# SVD on log matrix centered
from sklearn.decomposition import TruncatedSVD
svd=TruncatedSVD(8,random_state=0); U=svd.fit_transform(L.values)
Uf=pd.DataFrame(U,index=L.index,columns=[f'u{i}' for i in range(8)])
V=pd.DataFrame(svd.components_.T,index=L.columns,columns=[f'v{i}' for i in range(8)])
O=o.set_index('outlet_id').join(op).join(gs).join(Uf)
O['new']=O.opened_at.notna().astype(int)
O['age_m']=np.where(O.new==1,((HIST_END-pd.to_datetime(O.opened_at)).dt.days/30.4),24)
for c in ['type','district','locality']: O[c]=O[c].astype('category')
O['o_tot']=O.o_tot.fillna(0); O['o_nsku']=O.o_nsku.fillna(0)
O['o_tot_rate']=O.o_tot/np.minimum(O.age_m,12).clip(lower=1)*np.minimum(O.age_m,12)/np.minimum(O.age_m,12) 
# target-encodings on stocked: median q by sku x type, sku x district, sku overall
stk=st[st.n_ship>=2].merge(o[['outlet_id','type','district','locality','is_key_account']])
te_t=stk.groupby(['sku_id','type']).lq.median().rename('te_type')
te_d=stk.groupby(['sku_id','district']).lq.median().rename('te_dist')
te_s=stk.groupby('sku_id').lq.agg(['median','count']).rename(columns={'median':'te_sku','count':'sku_n'})
# outlet-level "size" relative: outlet's residual vs type-sku median
stk2=stk.merge(te_t.reset_index())
stk2['res']=stk2.lq-stk2.te_type
ores=stk2.groupby('outlet_id').res.agg(['mean','count']).rename(columns={'mean':'o_res','count':'o_res_n'})
# group-level outlet residual
stk2=stk2.merge(s[['sku_id','group']])
ogres=stk2.groupby(['outlet_id','group']).res.mean().rename('og_res')
def feat(p):
    f=p[['outlet_id','sku_id']].merge(s[['sku_id','group','price_kzt','min_pack']],on='sku_id')
    f=f.merge(O.reset_index(),on='outlet_id',how='left')
    f=f.merge(te_t.reset_index(),on=['sku_id','type'],how='left').merge(te_d.reset_index(),on=['sku_id','district'],how='left')
    f=f.merge(te_s.reset_index(),on='sku_id',how='left').merge(ores.reset_index(),on='outlet_id',how='left')
    f=f.merge(ogres.reset_index(),on=['outlet_id','group'],how='left')
    # SVD reconstruction
    f['svd_hat']=np.einsum('ij,ij->i',f[[f'u{i}' for i in range(8)]].values, V.loc[f.sku_id].values)
    f=f.join(V.loc[f.sku_id].reset_index(drop=True))
    f['sku_cat']=f.sku_id.astype('category'); f['group']=f.group.astype('category')
    return f
