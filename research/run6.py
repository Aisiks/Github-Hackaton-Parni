import sys; sys.path.insert(0,'/home/claude/work')
from feats import *
fv=feat(val); fv['y']=np.log1p(val.units_per_month.values)
fv['r']=fv.y-fv.te_type.fillna(fv.te_sku)-0.5*fv.o_res.fillna(0)
print(fv.groupby('group',observed=True).r.median().round(3))
print(fv.groupby('type',observed=True).r.median().round(3))
print(fv.groupby('new').r.median().round(3))
# val target granularity
u=val.units_per_month; print('multiple of .5:',((u*2)%1==0).mean()); 
vv=val.merge(s,on='sku_id'); print('2-month total multiple of min_pack:',(((vv.units_per_month*2)%vv.min_pack)==0).mean())
# placements: alive ones vs val
pl=pd.read_csv('placements.csv'); fp=feat(pl); fp['y']=np.log1p(pl.y23)
fp['r']=fp.y-fp.te_type.fillna(fp.te_sku)-0.5*fp.o_res.fillna(0)
print('placements alive share',(pl.y23>0).mean(),' resid median alive',fp[pl.y23>0].r.median(),' val resid median',fv.r.median())
# dead placement predictability: is death related to predicted potential vs min_pack?
fp['pot']=np.expm1(fp.te_type.fillna(fp.te_sku)+0.5*fp.o_res.fillna(0)-0.7)
fp['dead']=(pl.y23==0).astype(int); fp['packs2m']=2*fp.pot/fp.min_pack
print(fp.groupby(pd.qcut(fp.packs2m,8),observed=True).dead.mean().round(2))
