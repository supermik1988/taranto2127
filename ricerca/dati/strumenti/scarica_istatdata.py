"""Scarica da IstatData le tavole comunali di Taranto usate da pacchetto.py.

Uso:
    python ricerca/dati/strumenti/scarica_istatdata.py "<originali>/istat/istatdata" \
        DF_DCSS_ISTR_LAV_PEN_2_TV_1 DF_DCSS_ISTR_LAV_PEN_2_TV_3 DF_DCSS_EMPLP_2_COM \
        DF_DCSS_POPHH_PHH_1_GC DF_DCSS_POPHH_PHH_4_COM DF_DCSS_POP_DEMCITMIG_TV_1

Nella cartella deve già esserci dataflow.xml, il catalogo delle tavole:
    https://esploradati.istat.it/SDMXWS/rest/dataflow/IT1
Il bilancio demografico (bilancio_073027.csv) si scarica a parte, con gli anni limitati:
    https://esploradati.istat.it/SDMXWS/rest/data/IT1,22_315/A.073027..9?startPeriod=2021
taranto_sezioni_2011.csv è R16_indicatori_2011_sezioni.csv (in dati-cpa_2011.zip): si tengono
l'intestazione e le righe con PROCOM 73027.

Tra una richiesta e l'altra passano 20 secondi: ISTAT blocca chi ne fa più di 5 al minuto.
I file già presenti non si riscaricano.
"""

import re,sys,time,urllib.request,os
D=sys.argv[1]; BASE='https://esploradati.istat.it/SDMXWS/rest/'
x=open(D+'/dataflow.xml',encoding='utf8').read()
ds={}
for m in re.finditer(r'<structure:Dataflow id="([^"]+)".*?</structure:Dataflow>',x,re.S):
    r=re.search(r'<Ref id="([^"]+)"[^>]*class="DataStructure"',m.group(0))
    n=re.search(r'<common:Name xml:lang="it">(.*?)</common:Name>',m.group(0))
    ds[m.group(1)]=(r.group(1) if r else '', n.group(1) if n else '')
for i,(d,n) in ds.items():
    if re.search(r'bilancio',n,re.I) and 'POP' in d: print('BIL',i,n,d)
def get(u,acc,f):
    if os.path.exists(f) and os.path.getsize(f)>0: return open(f,encoding='utf8').read()
    time.sleep(20)
    try:
        t=urllib.request.urlopen(urllib.request.Request(BASE+u,headers={'Accept':acc,'User-Agent':'Mozilla/5.0'}),timeout=110).read().decode('utf8')
    except urllib.error.HTTPError as e:
        print('ERR',e.code,u); return ''
    except Exception as e:
        print('ERR',e,u); return ''
    open(f,'w',encoding='utf8').write(t); return t
for fl in sys.argv[2:]:
    d=ds[fl][0]
    s=get(f'datastructure/IT1/{d}','application/vnd.sdmx.structure+xml;version=2.1',f'{D}/dsd_{d}.xml')
    dims=[a for p,a in sorted((int(p),a) for a,p in re.findall(r'<structure:Dimension id="([^"]+)"[^>]*position="(\d+)"',s))]
    if 'REF_AREA' not in dims: print(fl,'dimensioni',dims); continue
    key='.'.join('073027' if a=='REF_AREA' else '' for a in dims)
    c=get(f'data/IT1,{fl}/{key}','application/vnd.sdmx.data+csv;version=1.0.0',f'{D}/{fl}_073027.csv')
    print(fl,dims,len(c.splitlines()),'righe',flush=True)
