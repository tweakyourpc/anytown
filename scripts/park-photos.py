#!/usr/bin/env python3
"""Collects reference photos of the park sights, slowly, and files them by park and sight.

    park-photos.py FOLDER SIGHTS.json [--once]

Takes only public domain photos from Wikimedia Commons (most are by the park service and the
geological survey). One request at a time with a long pause; when the archive says it is busy it
waits, longer every time. A photo that was deleted from the folder does not come back.
Files put into "Drop photos here" are sorted by their name, or by the position stored in the photo.
SIGHTS.json comes from: node scripts/sights-json.mjs
"""
import html,json,math,random,re,shutil,sys,time,unicodedata,urllib.error,urllib.parse,urllib.request
from pathlib import Path

PAUSE,EACH,WIDTH=(25,40),8,1920
AGENT={'User-Agent':'park-photo-reference/1.0 (personal reference collection; one request at a time)'}
DROP,UNSURE='Drop photos here','Not recognized'
plain=lambda t:re.sub(r'[^a-z0-9 ]+',' ',unicodedata.normalize('NFD',re.sub(r"['’ʻ]",'',t)).encode('ascii','ignore').decode().lower())
text=lambda t:re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',t or ''))).strip()
safe=lambda t:re.sub(r'[/\\:*?"<>|]','-',t).strip()
COMMON=set('the a of at in on and natural historic entrance light lighthouse tower view overlook trailhead summit national park mountain'.split())

def words(name):
    own=[w for w in plain(name).split() if w not in COMMON]
    return own or plain(name).split()
def fits(sight,about):
    """The photo must name the sight and its park."""
    have=set(plain(about).split());park=[w for w in words(sight['park']) if len(w)>3] or words(sight['park'])
    return all(w in have for w in words(sight['name'])) and any(w in have for w in park)
SORTS=[('historic',r'\b(18\d\d|19[0-4]\d|historic photo|glass plate|stereo\w*|postcard|engraving)\b'),
    ('aerial',r'\b(aerial|from above|from the air|drone|helicopter|overhead|satellite|birds eye)\b'),
    ('night',r'\b(night|milky way|stars|moon\w*)\b'),('winter',r'\b(winter|snow\w*|ice|frozen)\b'),
    ('close',r'\b(close ?up|detail|macro|closeup|texture|vent|crater|bacteri\w+|mats?)\b'),('people',r'\b(visitors?|tourists?|hikers?|ranger|crowd|boardwalk)\b')]
def sort_of(title,about=''):
    for part in (plain(title),plain(about)):
        for name,pattern in SORTS:
            if re.search(pattern,part):return name
    return 'view'
def drawing(title):return re.search(r'\b(map|diagram|logo|sign|stamp|poster|plan|chart|seal|drawing|painting|brochure|haer|habs|portrait)\b',plain(title))
def choose(found,room):
    """A mixed handful: first one of every sort, then the best of the rest. Old photos come last."""
    seen,first,rest={},[],[]
    for p in found:
        n=seen[p['sort']]=seen.get(p['sort'],0)+1;(first if n==1 and p['sort']!='historic' else rest).append(p)
    rest.sort(key=lambda p:p['sort']=='historic');return (first+rest)[:room]

class Busy(Exception):
    def __init__(self,wait=0,why=''):self.wait,self.why=wait,why
class Collector:
    def __init__(self,folder,sights):
        self.folder=Path(folder);self.sights=sights;self.memory=self.folder/'.collector.json';self.trouble=0;self.later=True
        self.state=json.loads(self.memory.read_text()) if self.memory.exists() else {'done':{},'photos':[]}
        (self.folder/DROP).mkdir(parents=True,exist_ok=True)
    def save(self):
        new=self.memory.with_suffix('.new');new.write_text(json.dumps(self.state,ensure_ascii=False,indent=1));new.replace(self.memory);self.page()
    def place(self,s):p=self.folder/safe(s['park'])/safe(s['name']);p.mkdir(parents=True,exist_ok=True);return p
    def ask(self,url):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers=AGENT),timeout=60) as r:return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429,500,502,503,504):
                after=e.headers.get('Retry-After') or '';raise Busy(int(after) if after.isdigit() else 0,f'code {e.code}')
            raise
        except (urllib.error.URLError,TimeoutError,ConnectionError):raise Busy()
    def wait(self,seconds):
        end=time.time()+seconds
        while time.time()<end:self.sort_dropped();time.sleep(min(20,max(0,end-time.time())))
    def patiently(self,url,skip=None):
        while True:
            self.wait(random.uniform(*PAUSE))
            try:
                data=self.ask(url)
                if data[:1]==b'{' and b'"error"' in data[:200]:raise Busy(why=json.loads(data)['error'].get('code',''))
                self.trouble=0;return data
            except Busy as b:
                if skip and skip in b.why:raise
                self.trouble+=1;pause=max(b.wait,min(7200,300*2**(self.trouble-1)));print(f'the archive is busy ({b.why}), waiting {pause//60} minutes',flush=True);self.wait(pause)
    def search(self,s,query,category=False):
        q=dict(action='query',format='json',formatversion='2',maxlag='5',**(dict(generator='categorymembers',gcmtitle='Category:'+query,gcmtype='file',gcmlimit='100') if category else dict(generator='search',gsrnamespace='6',gsrlimit='50',gsrsearch=query+' filetype:bitmap')),prop='imageinfo',
            iiprop='url|size|mime|extmetadata',iiurlwidth=str(WIDTH),iiextmetadatafilter='LicenseShortName|Artist|ImageDescription|Categories|DateTimeOriginal')
        pages=json.loads(self.patiently('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(q),None if category else 'search')).get('query',{}).get('pages',[]);out=[]
        for p in sorted(pages,key=lambda p:p.get('index',99)):
            i=(p.get('imageinfo') or [{}])[0];m={k:text(str(v.get('value',''))) for k,v in i.get('extmetadata',{}).items()}
            title=re.sub(r'^File:|\.\w+$','',p['title']);about=' '.join([title,m.get('ImageDescription',''),m.get('Categories','')]);license=m.get('LicenseShortName','')
            if not (license.lower().startswith('public domain') or license.upper().startswith('CC0')):continue
            if i.get('mime') not in ('image/jpeg','image/png') or i.get('width',0)<1000 or drawing(title) or not (category or fits(s,about)):continue
            out.append(dict(title=title,about=m.get('ImageDescription','')[:400],by=m.get('Artist','')[:120],license=license,date=m.get('DateTimeOriginal','')[:30],page=i.get('descriptionurl'),get=i.get('thumburl') or i['url'],sort=sort_of(title,m.get('ImageDescription',''))))
        return out
    def below(self,name):
        """The categories inside a category."""
        q=dict(action='query',format='json',formatversion='2',maxlag='5',list='categorymembers',cmtitle='Category:'+name,cmtype='subcat',cmlimit='20')
        names=[c['title'].removeprefix('Category:') for c in json.loads(self.patiently('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(q))).get('query',{}).get('categorymembers',[])]
        return [n for n in names if not re.search(r'\b(maps?|logos?|videos?|people|signs?|books?|stamps?)\b',n,re.I)][:4]
    def collect(self,s):
        key=s['park']+'|'+s['name'];had={p['page'] for p in self.state['photos']};found=[]
        # The archive has a category for most sights. Reading it is much lighter than a search.
        for name in dict.fromkeys((s['name'],s['name'].removeprefix('The '))):
            if not re.search('double|john|mesa arch|chimney|boardwalk|high peaks|signal|skull|balanced',s['name'],re.I):
                found+=self.search(s,name,True)
                if len(found)<4:
                    for more in self.below(name):found+=self.search(s,more,True)
        for query in () if len(found)>=4 else (f'"{s["name"]}" {s["park"]}',' '.join(words(s['name']))+' '+s['park']+' National Park Service'):
            found=[p for p in found if p['page'] not in had]
            # The search of the archive is often overloaded. The rest does not wait for it; there is a second round.
            try:more=self.search(s,query)
            except Busy:self.later=True;break
            found+=[p for p in more if p['page'] not in had and p['page'] not in {q['page'] for q in found}]
            if len(found)>=EACH:break
        found=list({p['page']:p for p in found if p['page'] not in had}.values());n=sum(p['sight']==key for p in self.state['photos'])
        for p in choose(found,EACH-n):
            try:data=self.patiently(p.pop('get'))
            except urllib.error.HTTPError as e:print('skipped',p['title'],e.code,flush=True);continue
            n+=1;name=f"{safe(s['name'])} {n:02d} {p['sort']}{'.png' if data[:4]==bytes([137,80,78,71]) else '.jpg'}";(self.place(s)/name).write_bytes(data)
            self.state['photos'].append({**p,'sight':key,'kind':s['kind'],'file':f"{safe(s['park'])}/{safe(s['name'])}/{name}"});self.save()
        self.state['done'][key]=n;self.save();print(f"{s['park']}: {s['name']}: {n} photos ({len(self.state['done'])} of {len(self.sights)} sights)",flush=True)
    # Photos a person has put into the folder
    def position(self,file):
        try:
            from PIL import Image
            g=Image.open(file).getexif().get_ifd(0x8825);f=lambda v,r:(float(v[0])+float(v[1])/60+float(v[2])/3600)*(-1 if r in 'SW' else 1)
            return f(g[2],g[1]),f(g[4],g[3])
        except Exception:return None
    def recognize(self,file):
        have=set(plain(file.stem.replace('_',' ').replace('-',' ')).split())
        named=[s for s in self.sights if all(w in have for w in words(s['name']))]
        if named:return max(named,key=lambda s:len(words(s['name']))),'its name'
        at=self.position(file)
        if at:
            far=lambda s:math.hypot((s['at'][0]-at[0])*111,(s['at'][1]-at[1])*111*math.cos(math.radians(at[0])));s=min(self.sights,key=far)
            if far(s)<3:return s,'its position'
        return None,None
    def sort_dropped(self):
        changed=False
        for file in sorted((self.folder/DROP).rglob('*')):
            if not file.is_file() or file.name.startswith('.') or file.suffix.lower() not in ('.jpg','.jpeg','.png','.webp','.tif','.tiff','.heic') or time.time()-file.stat().st_mtime<10 and time.time()-file.stat().st_ctime<10:continue
            s,why=self.recognize(file);target=self.place(s) if s else self.folder/UNSURE;target.mkdir(exist_ok=True)
            stem=f"{safe(s['name'])} own {sort_of(file.stem)}" if s else file.stem;n=1
            while (to:=target/f'{stem} {n:02d}{file.suffix.lower()}').exists():n+=1
            shutil.move(file,to);changed=True;print(f"{file.name} -> {to.relative_to(self.folder)}"+(f' by {why}' if why else ''),flush=True)
            if s:self.state['photos'].append(dict(title=file.stem,about='',by='',license='check the credit',page=str(to.relative_to(self.folder)),sort=sort_of(file.stem),sight=s['park']+'|'+s['name'],kind=s['kind'],file=str(to.relative_to(self.folder))))
        if changed:self.save()
    def page(self):
        e=html.escape;by={}
        for p in self.state['photos']:
            if (self.folder/p['file']).exists():by.setdefault(p['sight'],[]).append(p)
        body=''.join(f"<h2>{e(k.split('|')[1])} <small>{e(k.split('|')[0])}</small></h2><div>"+''.join(f"<figure><a href=\"{urllib.parse.quote(p['file'])}\"><img loading=lazy alt=\"{e(p['title'])}\" src=\"{urllib.parse.quote(p['file'])}\"></a><figcaption>{e(p['sort'])}: {e(p['title'][:90])}</figcaption></figure>" for p in v)+'</div>' for k,v in by.items())
        (self.folder/'See all photos.html').write_text(f"<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content='width=device-width'><title>Park photos</title><style>body{{font:16px system-ui;margin:24px;background:#f5f3ee;color:#222}}small{{color:#666;font-weight:400}}div{{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}}figure{{margin:0}}img{{width:100%;height:170px;object-fit:cover}}figcaption{{font-size:13px}}</style><h1>Park photos</h1><p>{sum(map(len,by.values()))} photos of {len(by)} sights. {len(self.state['done'])} of {len(self.sights)} sights searched so far. Delete a photo you do not want; it will not come back.</p>{body}</html>")
    def run(self,once=False):
        self.page()
        for s in self.sights:
            if s['park']+'|'+s['name'] not in self.state['done']:self.collect(s)
            if once:return
        # Second round, an hour later: the sights that still have few.
        for _ in range(5):
            few=[s for s in self.sights if self.state['done'].get(s['park']+'|'+s['name'],0)<4]
            if not few or not self.later:break
            self.later=False;self.wait(3600)
            for s in few:self.collect(s)
        print('every sight has been searched; still sorting what is dropped',flush=True)
        while True:self.sort_dropped();time.sleep(30)

if __name__=='__main__':
    folder,sights=sys.argv[1:3];Collector(folder,json.loads(Path(sights).read_text())).run('--once' in sys.argv)
