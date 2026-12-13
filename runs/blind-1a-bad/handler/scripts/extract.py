import sys, re, csv, html
from html.parser import HTMLParser

class P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.notes=[]; self.cur=None; self.depth=0; self.inh3=False; self.indt=False; self.links=set()
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='div':
            if self.cur is not None: self.depth+=1
            elif re.fullmatch(r'annot_\d+', a.get('id') or ''):
                self.cur={'id':a['id'],'title':'','dts':[]}; self.depth=1
        if tag=='span' and re.fullmatch(r'annot_link_\d+', a.get('id') or ''):
            self.links.add(a['id'])
        if self.cur is not None:
            if tag=='h3': self.inh3=True
            if tag=='dt': self.indt=True; self.cur['dts'].append('')
    def handle_endtag(self,tag):
        if self.cur is not None:
            if tag=='h3': self.inh3=False
            if tag=='dt': self.indt=False
            if tag=='div':
                self.depth-=1
                if self.depth==0: self.notes.append(self.cur); self.cur=None
    def handle_data(self,d):
        if self.cur is None: return
        if self.inh3: self.cur['title']+=d
        if self.indt: self.cur['dts'][-1]+=d

def parse(path):
    p=P(); p.feed(open(path,encoding='utf-8',errors='strict').read()); return p
if __name__=='__main__':
    for f in sys.argv[1:]:
        p=parse(f)
        print(f, 'notes', len(p.notes), 'links', len(p.links))
        kinds={}
        for n in p.notes:
            for d in n['dts']:
                k=re.match(r'\s*(\w+(?: \w+)?)',d).group(1); kinds[k]=kinds.get(k,0)+1
            if not n['dts']: kinds['<none>']=kinds.get('<none>',0)+1
            if not re.match(r'\s*Note \d+: ', n['title']): print('  odd title format', n['id'])
        print('  dt kinds', kinds)
        ids=[n['id'] for n in p.notes]; print('  dup ids', len(ids)-len(set(ids)), 'link-without-note', len(p.links-{i.replace('annot_','annot_link_') for i in ids}), 'note-without-link', len({i.replace('annot_','annot_link_') for i in ids}-p.links))
