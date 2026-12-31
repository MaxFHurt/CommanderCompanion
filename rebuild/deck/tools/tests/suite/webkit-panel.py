# Safari's engine (WebKitGTK), which the Chromium suite cannot stand in for: opens every section of a deck's Build panel and says
# whether anything runs past the panel and is cut off (owner's iPhone, 31 Dec 2026). By hand, about 20 s a size:
#   apt-get install -y --no-install-recommends webkit2gtk-driver;  sh setup.sh <W>;  cd <W>/proto
#   ln -s ../snapshot candidate/_s; ln -s ../data2 candidate/_d; zcat snapshot/cards.json.gz > snapshot/c.json; serve candidate/ on 8899
#   Xvfb :77 -screen 0 1400x1300x24 &  DISPLAY=:77 WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 WebKitWebDriver --port=7001 &
#   python3 webkit-panel.py 393 900 http://127.0.0.1:8899/index.html phone 7001   (also 900 480, 834 1190)
import json,urllib.request,base64,sys,time,os
W,H,url,tag=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3],sys.argv[4]; P=sys.argv[5]
B='http://127.0.0.1:'+P
op=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def rq(m,p,b=None):
    r=urllib.request.Request(B+p,method=m,data=None if b is None else json.dumps(b).encode(),headers={'Content-Type':'application/json'})
    try: return json.load(op.open(r,timeout=100))['value']
    except urllib.error.HTTPError as e: print('HTTP',e.read()[:600]); raise
s=rq('POST','/session',{'capabilities':{'alwaysMatch':{'webkitgtk:browserOptions':{'binary':'/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser','args':['--automation']}}}})['sessionId'];S='/session/'+s
js=lambda c,*a:rq('POST',S+'/execute/sync',{'script':c,'args':list(a)})
ja=lambda c:rq('POST',S+'/execute/async',{'script':'const done=arguments[arguments.length-1];(async()=>{'+c+'})().then(done,e=>done("ERR "+e))','args':[]})
rq('POST',S+'/timeouts',{'script':90000})
def shot(n): open('/tmp/wk-%s-%s.png'%(tag,n),'wb').write(base64.b64decode(rq('GET',S+'/screenshot')))
try:
    rq('POST',S+'/window/rect',{'x':0,'y':0,'width':W,'height':H})
    rq('POST',S+'/url',{'url':url})
    print(ja('''const f0=window.fetch;window.fetch=async(u,o)=>{u=String(u&&u.url||u);let m;
 if(m=/pages\\/precon\\/([a-z0-9-]+)\\.json/.exec(u))return f0('_s/precon/'+m[1]+'.json');
 if(m=/pages\\/commanders\\/([a-z0-9-]+)\\/([a-z0-9-]+)\\.json/.exec(u))return f0('_d/themes/'+m[1]+'__'+m[2]+'.json');
 if(m=/pages\\/commanders\\/([a-z0-9-]+)\\.json/.exec(u))return f0('_s/edhrec/'+m[1]+'.json');
 if(/^https/.test(u))throw new Error('off');return f0(u,o)};
 for(let i=0;i<300&&!(window.BUILD&&typeof useFull==='function'&&S.profile&&S.profile.decks);i++)await new Promise(r=>setTimeout(r,50));
 const rows=await(await f0('_s/c.json')).json(),best=new Map();for(const o of rows){const c=fromScryfall(o);if(c&&!best.has(norm(c.n)))best.set(norm(c.n),c)}
 useFull([...best.values()],'2026-10-06',true);S.noAsk=true;S.recFresh=true;useTags(await(await f0('_s/tags.json')).json());
 await loadPreconLive('wakanda-forever','Wakanda Forever');const d=S.draft;S.profile.decks.unshift(d);S.draft=null;S.deckId=d.id;S.view='decks';S.open=true;S.tab=arguments&&0||'list';await loadEdh(d.commander);render();return innerWidth+'x'+innerHeight'''))
    A='''const p=document.querySelector('.work>.panel').getBoundingClientRect(),a=document.querySelector('.app').getBoundingClientRect(),k=[...document.querySelectorAll('.work>.panel *')].filter(e=>e.getClientRects().length&&getComputedStyle(e).position!=='absolute'&&!e.closest('.row.bar,select')&&!(e.parentElement.closest('details:not([open])')&&!(e.closest('summary'))));const inner=e=>{for(let x=e.parentElement;x&&!x.matches('.work');x=x.parentElement)if(/auto|scroll|hidden/.test(getComputedStyle(x).overflowY))return true;return false};const out=k.filter(e=>!inner(e)&&e.getBoundingClientRect().bottom>p.bottom+1);return (out.length?'CUT OFF '+Math.round(Math.max(...out.map(e=>e.getBoundingClientRect().bottom))-p.bottom)+'px past the panel':'ok')+' panel '+Math.round(p.height)+' doc '+document.documentElement.scrollHeight+' app '+Math.round(a.height)+' iw '+innerWidth+'x'+innerHeight+' '+document.querySelector('.app').className'''
    print('list',js(A))
    js('''document.querySelector('[data-act="tab"][data-v="build"]')?.click()''');time.sleep(.8);print('build',js(A))
    n=js('''return document.querySelectorAll('.bsec').length''')
    for i in range(n):
      js('''document.querySelectorAll('.bsec')[arguments[0]]?.querySelector('summary').click()''',i);time.sleep(.3);print('sec',i,js('return document.querySelectorAll(".bsec")[arguments[0]]?.id+" open="+document.querySelectorAll(".bsec")[arguments[0]]?.open',i),js(A))
    js('''document.querySelector('.bfoot')?.scrollIntoView({block:'end'})''');time.sleep(.3);shot('bottom')
    js('''document.querySelector('[data-act="regen"]').click()''');time.sleep(.4);js('''document.querySelector('[data-act="regen-go"]').click()''')
    for i in range(1):time.sleep(2)
    print('regen',js(A))
    js('''document.querySelector('#modal').hidden=true''');
    for i in range(n): js('''document.querySelectorAll('.bsec')[arguments[0]]?.querySelector('summary').click()''',i)
    time.sleep(.3);print('toggled',js(A))
finally: rq('DELETE',S)
