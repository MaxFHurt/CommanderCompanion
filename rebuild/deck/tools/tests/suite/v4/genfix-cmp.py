# cmp.py <base-dir> <new-dir>: per deck, score shown (app with data, eng without), plain, cards out/in, bad cards, staples
import json,sys
MB={'Urza, Planeswalker','Mishra, Lost to Phyrexia','Brisela, Voice of Nightmares','Chittering Host','Hanweir, the Writhing Township','Titania, Gaea Incarnate','Ragnarok, Divine Deliverance'}
CORE={'Sol Ring','Arcane Signet','Command Tower'}
def load(d):
  R={}
  for k in ['on_edh','on_no']:
    for l in open(d+'/%s.jsonl'%k):
      j=json.loads(l); R[(j['cmd'],j['tier'],j['noedh'])]=j
  return R
A=load(sys.argv[1]); B=load(sys.argv[2]); full='-v' in sys.argv
tot=[0,0]; ch=0
for k in A:
  a=A[k]; b=B.get(k)
  if not b: print('missing',k); continue
  w='eng' if k[2] else 'app'
  x={r['n'] for r in a[w]['rows']}; y={r['n'] for r in b[w]['rows']}
  sa=a[w]['seen']['total']; sb=b[w]['seen']['total']; pa=a[w]['plain']['total']; pb=b[w]['plain']['total']
  tot[0]+=sa; tot[1]+=sb
  bad=[r['n'] for r in b[w]['rows'] if r['n']==k[0] or r['n'] in MB or r['t']=='Stickers']
  lost=[n for n in CORE if n in x and n not in y]
  if x!=y or sa!=sb: ch+=1
  print('%-28s %-6s %-4s seen %3s>%3s plain %3s>%3s  -%d +%d %s%s'%(k[0][:28],k[1],'no' if k[2] else 'edh',sa,sb,pa,pb,len(x-y),len(y-x),('BAD '+str(bad)) if bad else '',(' LOST '+str(lost)) if lost else ''))
  if full and x!=y: print('     OUT',sorted(x-y)); print('     IN ',sorted(y-x))
print('decks changed',ch,' mean seen %.2f > %.2f'%(tot[0]/len(A),tot[1]/len(A)))
