import sys, os, re, csv
SRC, OUT = sys.argv[1], sys.argv[2]
rows=[]
for side in ['before','after']:
    for p in ['home','news','tickets','survey','template']:
        f=f'{side}/reports/{p}.html'; t=open(os.path.join(SRC,f),encoding='utf-8').read()
        for cls,num in re.findall(r'<tr class="criterion ([a-z]+)[^"]*">\s*<td></td>\s*<td>(\d+\.\d+\.\d+)</td>', t):
            rows.append([side,p,num,cls,f])
with open(os.path.join(OUT,'report-results.csv'),'w',encoding='utf-8',newline='') as fh:
    w=csv.writer(fh,lineterminator='\n'); w.writerow(['side','page','criterion','result','report_file']); w.writerows(rows)
print(len(rows), sum(r[3]=='fail' for r in rows))
