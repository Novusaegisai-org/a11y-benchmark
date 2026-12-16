import sys,os,re,collections
d=sys.argv[1]
recs=[]; keys=collections.Counter(); bad=0
for f in sorted(os.listdir(d)):
    t=open(os.path.join(d,f),encoding='utf-8').read()
    m=re.match(r'---\s*\n(.*?)\n---',t,re.S)
    if not m: bad+=1; continue
    fm={}
    for line in m.group(1).splitlines():
        mm=re.match(r'^([A-Za-z0-9_-]+):\s*(.*)$',line)
        if mm: fm[mm.group(1)]=mm.group(2).strip().strip('"\'')
    keys.update(fm.keys()); recs.append(fm)
print('files',len(recs),'nofm',bad)
print('keys',dict(keys))
tc=[r for r in recs if r.get('layout')=='testcase']
print('testcase layout',len(tc))
print('result',collections.Counter(r.get('result','').upper() for r in tc))
print('standard',collections.Counter(r.get('standard') for r in tc))
refs=collections.Counter(r.get('standard-ref') for r in tc)
print('distinct standard-ref',len(refs))
# SC-number format check
pat=collections.Counter('has-SC-number' if re.search(r'\b\d\.\d\.\d+\b',r.get('standard-ref','')) else 'no-SC-number' for r in tc)
print('ref format',pat)
for sc in ['1.3.2','2.4.3']:
    hit=[r for r in tc if re.search(r'(?<![\d.])'+re.escape(sc)+r'(?![\d])',r.get('standard-ref',''))]
    print(sc,len(hit),collections.Counter(r.get('result','').upper() for r in hit),'multi-SC refs among hits',sum(1 for r in hit if len(re.findall(r'\b\d\.\d\.\d+\b',r.get('standard-ref','')))>1))
# how many refs cite more than one SC overall
print('refs citing >1 SC', sum(1 for r in tc if len(set(re.findall(r'\b\d\.\d\.\d+\b',r.get('standard-ref',''))))>1))
print('tcid present',sum(1 for r in tc if r.get('tcid')), 'unique', len(set(r.get('tcid') for r in tc)))
