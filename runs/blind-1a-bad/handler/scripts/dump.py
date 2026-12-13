import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract import parse
for f in sys.argv[1:]:
    print('##', f)
    for n in parse(f).notes:
        print(n['id'], '|', ' '.join(n['title'].split()))
        for d in n['dts']: print('    ', ' '.join(d.split()))
