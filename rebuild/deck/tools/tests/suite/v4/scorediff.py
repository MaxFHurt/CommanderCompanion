# Card-by-card comparison of two v4/scorereview.js runs (settings off and on): both scores and the parts that moved, roles,
# players' agreement (the commander's EDHREC page, an outside check), deck price, and every card out and in with its price,
# EDHREC rank (r), share of the commander's players who run it (inc) and strength value (sv).
# Usage: python3 v4/scorediff.py <runs-folder> <commander part> <apex|budget> <no|edh> [eng|app]
#   <runs-folder> holds off_edh.jsonl, on_edh.jsonl, off_no.jsonl, on_no.jsonl; PROTO=<proto folder> (default ..) finds the pages.
#   eng = the engine's build, app = after the strength finish (default: app with play data, eng without)
import json,sys,re,unicodedata,os
def slug(n):
    n=n.split(' // ')[0].lower(); n=unicodedata.normalize('NFD',n); n=''.join(ch for ch in n if unicodedata.category(ch)!='Mn')
    return re.sub(r'\s+','-',re.sub(r'[^a-z0-9 -]','',n).strip())
def page(n):
    for p in [PROTO+'/snapshot/edhrec/',PROTO+'/data2/edhrec/']:
        f=p+slug(n)+'.json'
        if os.path.exists(f):
            j=json.load(open(f)); m={}
            for L in j['container']['json_dict']['cardlists']:
                for v in L['cardviews']:
                    if v.get('potential_decks'): m[v['name']]=max(m.get(v['name'],0), v['num_decks']/v['potential_decks'])
            return m
    return {}
PROTO=os.environ.get('PROTO','..'); RUNS=sys.argv[1] if len(sys.argv)>1 else '.'
R={}
for k in ['off_edh','on_edh','off_no','on_no']:
    for l in open(RUNS+'/%s.jsonl'%k):
        j=json.loads(l); R[(j['cmd'],j['tier'],j['noedh'],k[:2]=='on')]=j
def show(c,t,ne,w=None):
    a=R[(c,t,ne,False)]; b=R[(c,t,ne,True)]; w=w or ('eng' if ne else 'app'); A=a[w]; Bb=b[w]; pm=page(c)
    print('\n=====',c,t,'NO DATA' if ne else 'with data','['+w+']','aims',a['aims'],'>',b['aims'])
    for s in ['plain','seen']:
        print(' ',s,A[s]['total'],'>',Bb[s]['total'],' parts',{k:(A[s]['parts'][k],Bb[s]['parts'][k]) for k in A[s]['parts'] if A[s]['parts'][k]!=Bb[s]['parts'][k]})
    for k in ['routes','balance','mana','quality','synergy']:
        if A['seen']['why'].get(k)!=Bb['seen']['why'].get(k): print('   why',k,':',A['seen']['why'].get(k),'\n        >',Bb['seen']['why'].get(k))
    print('  roles',{k:(A['roles'][k],Bb['roles'][k],A['T'].get(k)) for k in A['roles'] if k in('ramp','draw','removal','wipe','protect','tutor','counter')},'lands',A['lands'],Bb['lands'],'power',A['power'],Bb['power'])
    print('  chains',a['eng']['chains'],'>',b['eng']['chains'])
    an={x['n']:x for x in A['rows']}; bn={x['n']:x for x in Bb['rows']}
    def ag(rows):
        v=[pm.get(x['n'],pm.get(x['n'].split(' // ')[0],0)) for x in rows if not x['land']]
        return round(sum(v)/max(1,len(v)),3)
    def tot(rows): return round(sum((x['p'] or 0)*x['q'] for x in rows))
    def amv(rows):
        v=[x['mv'] for x in rows if not x['land']]; return round(sum(v)/len(v),2)
    print('  players agreement',ag(A['rows']),'>',ag(Bb['rows']),' price',tot(A['rows']),'>',tot(Bb['rows']),' avg mv',amv(A['rows']),'>',amv(Bb['rows']),' finishers',sum(x['fin'] for x in A['rows']),'>',sum(x['fin'] for x in Bb['rows']))
    def line(x): return '%-34s mv%s $%-6s r%-6s inc%.2f sv%s %s%s'%(x['n'][:34],x['mv'],x['p'],x['r'],pm.get(x['n'],pm.get(x['n'].split(' // ')[0],0)),x['sv'],','.join(x['roles']),' FIN' if x['fin'] else '')
    cut=[x for n,x in an.items() if n not in bn or bn[n]['q']<x['q']]; add=[x for n,x in bn.items() if n not in an or an[n]['q']<x['q']]
    print('  OUT (%d):'%len(cut)); [print('    - '+line(x)) for x in sorted(cut,key=lambda x:(x['land'],x['r'] or 99999))]
    print('  IN (%d):'%len(add)); [print('    + '+line(x)) for x in sorted(add,key=lambda x:(x['land'],x['r'] or 99999))]
if __name__=='__main__':
    c=[k for k in R if sys.argv[2].lower() in k[0].lower()][0][0]
    show(c,sys.argv[3],sys.argv[4]=='no',sys.argv[5] if len(sys.argv)>5 else None)
