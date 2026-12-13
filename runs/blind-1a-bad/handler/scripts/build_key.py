import sys, os, re, csv
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract import parse
SRC = sys.argv[1]; OUT = sys.argv[2]
pages = ['home','news','tickets','survey','template']
# SC number -> name, taken from BAD's own report tables
scname = {}
rep = open(os.path.join(SRC,'before/reports/home.html'),encoding='utf-8').read()
for num, name in re.findall(r'<tr class="criterion[^"]*">\s*<td></td>\s*<td>(\d+\.\d+\.\d+)</td>\s*<th><a[^>]*>([^<]+)</a>', rep):
    scname[num] = name.strip()
rows=[]; grows=[]; warn=[]
def norm(s): return ' '.join(s.split())
def add(page, ann_file, before, after, notes, only=None):
    for n in notes:
        num = re.search(r'\d+', n['id']).group(0)
        if only and num not in only: continue
        iid = f'{page}-{num}'
        title = norm(n['title']); m = re.match(r'Note \d+:\s*(.*)$', title)
        desc = m.group(1) if m else title
        if not m: warn.append(f'{iid}: title not in Note NN form')
        if len(desc.split())>20: warn.append(f'{iid}: description >20 words'); 
        scs=[]
        for d in n['dts']:
            d=norm(d)
            found = re.findall(r'(?<![\d.])(\d+\.\d+\.\d+)(?![\d.])', d)
            if len(found)>1: warn.append(f'{iid}: dt with multiple SC numbers')
            if found:
                for f in found:
                    stated = re.sub(r'^.*?\d+\.\d+\.\d+\s*-\s*','',d)
                    if f in scname and scname[f].lower()!=stated.lower():
                        warn.append(f'{iid}: stated SC number and stated name disagree per BAD report names')
                    if f not in scs: scs.append(f)
                    else: warn.append(f'{iid}: SC repeated within issue')
            else:
                g = re.search(r'Guideline\s+(\d+\.\d+)', d)
                if g: grows.append([iid, g.group(1), f'{ann_file}#{n["id"]}'])
                else: warn.append(f'{iid}: dt neither SC nor guideline')
        if not scs: scs=['unmapped']
        for c in scs: rows.append([iid,page,c,before,after,f'{ann_file}#{n["id"]}',desc])
for p in pages:
    af=f'before/annotated/{p}.html'
    add(p, af, f'before/{p}.html', f'after/{p}.html', parse(os.path.join(SRC,af)).notes)
# survey: the PHP annotated page repeats 01-07 of the static page and adds notes for the submitted-form states
php = parse(os.path.join(SRC,'before/annotated/survey.php')).notes
st = parse(os.path.join(SRC,'before/annotated/survey.html')).notes
sid = {n['id']:n for n in st}
for n in php:
    if n['id'] in sid and (norm(n['title']),[norm(d) for d in n['dts']])!=(norm(sid[n['id']]['title']),[norm(d) for d in sid[n['id']]['dts']]):
        warn.append(f'survey {n["id"]}: php annotated differs from static annotated')
extra = [re.search(r'\d+',n['id']).group(0) for n in php if n['id'] not in sid]
add('survey','before/annotated/survey.php','before/survey.php','after/survey.php',php,only=set(extra))
with open(os.path.join(OUT,'key.csv'),'w',encoding='utf-8',newline='') as fh:
    w=csv.writer(fh, lineterminator='\n'); w.writerow(['issue_id','page','criterion','before_file','after_file','annotation_ref','description']); w.writerows(rows)
with open(os.path.join(OUT,'key-guideline-refs.csv'),'w',encoding='utf-8',newline='') as fh:
    w=csv.writer(fh, lineterminator='\n'); w.writerow(['issue_id','guideline','annotation_ref']); w.writerows(grows)
for x in warn: print('WARN', x)
print('rows',len(rows),'issues',len({r[0] for r in rows}),'unmapped',sum(r[2]=='unmapped' for r in rows),'guideline refs',len(grows),'survey extra',extra)
