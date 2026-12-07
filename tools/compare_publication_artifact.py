#!/usr/bin/env python3
"""Read-only evidence: compare exact archived Pages artifact with current origin/edge."""
import argparse
import difflib
import hashlib
import json
import subprocess
import tarfile
import tempfile
import time
from pathlib import Path
from urllib.parse import urlsplit

ARTIFACTS=('data/latest.js','data/editorial.js','index.html','daily.html')
MARKERS=(b'data-cfemail',b'/cdn-cgi/l/email-protection',b'email-decode.min.js',b'mailto:',b'static.cloudflareinsights.com',b'data-cf-beacon',b'/cdn-cgi/challenge-platform',b'__CF$cv$params',b'cf-browser-verification')
BASE='https://aison.hk/'
def sha(data):
    return hashlib.sha256(data).hexdigest()
def markers(data):
    return {m.decode():data.count(m) for m in MARKERS}
def get(url, origin=None):
    with tempfile.TemporaryDirectory() as tmp:
        body=Path(tmp)/'body';headers=Path(tmp)/'headers'
        cmd=['curl','--silent','--show-error','--fail','--location','--max-time','20','--max-filesize','2097152','--header','Accept-Encoding: identity','--dump-header',str(headers),'--output',str(body),'--write-out','%{url_effective}',url]
        if origin:
            cmd[1:1]=['--resolve',f'aison.hk:443:{origin}']
        result=subprocess.run(cmd,capture_output=True,text=True,timeout=25)
        if result.returncode:
            raise RuntimeError(f'curl status {result.returncode}: {result.stderr[:250]}')
        if urlsplit(result.stdout).hostname!='aison.hk':
            raise RuntimeError('unexpected redirect host')
        selected={}
        for line in headers.read_text(errors='replace').splitlines():
            if line.startswith('HTTP/'):selected={'status':line}
            elif ':' in line:
                key,value=line.split(':',1)
                if key.lower() in ('cf-cache-status','age','etag','server','content-encoding','cf-ray'):
                    selected[key.lower()]=value.strip()
        return body.read_bytes(),selected,result.stdout

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('archive',type=Path)
    parser.add_argument('--origin',default='185.199.108.153')
    args=parser.parse_args()
    with tarfile.open(args.archive) as tar:
        selected={}
        for member in tar:
            name=member.name.removeprefix('./')
            if name in (*ARTIFACTS,'data/publication.json'):
                if not member.isfile() or member.size>2097152:raise ValueError(f'unsafe artifact member {name}')
                selected[name]=tar.extractfile(member).read()
    receipt=json.loads(selected['data/publication.json'])
    for path in ARTIFACTS:
        if sha(selected[path])!=receipt['artifacts'][path]:raise ValueError(f'artifact receipt mismatch {path}')
    print('ARCHIVE',json.dumps({'commit':receipt['commitSha'],'edition':receipt['editionDate'],'hashes':receipt['artifacts']}))
    stamp=str(int(time.time()))
    for label,origin,suffix in [('edge-ordinary',None,''),('edge-cache-bust',None,'?diagnostic='+stamp),('origin-direct',args.origin,'?diagnostic='+stamp)]:
        try:
            before,_,_=get(BASE+'data/publication.json'+suffix,origin)
            public_receipt=json.loads(before)
            comparable=public_receipt.get('commitSha')==receipt['commitSha'] and public_receipt.get('artifacts')==receipt['artifacts']
            print('RECEIPT',label,json.dumps({'commit':public_receipt.get('commitSha'),'edition':public_receipt.get('editionDate'),'comparable':comparable}))
            for path in (*ARTIFACTS,''):
                try:
                    raw,headers,effective=get(BASE+path+suffix,origin)
                    source=selected[path or 'index.html']
                    digest=sha(raw)
                    expected=public_receipt.get('artifacts',{}).get(path or 'index.html')
                    evidence={'mode':label,'path':path or '/','effective':effective,'bytes':len(raw),'sha256':digest,'receipt_sha256':expected,'matches_live_receipt':digest==expected,'headers':headers,'markers':markers(raw)}
                    if comparable:
                        evidence.update(archive_sha256=sha(source),matches_archive=digest==sha(source),archive_markers=markers(source))
                        if path in ('index.html','daily.html','') and raw!=source:
                            changes=[op for op in difflib.SequenceMatcher(None,source.splitlines(),raw.splitlines(),autojunk=False).get_opcodes() if op[0]!='equal']
                            evidence['changed_line_regions']=len(changes)
                            # Print only counts of known edge transform signatures; no page content, token or recipient data.
                            evidence['edge_marker_delta']={k:v-markers(source)[k] for k,v in markers(raw).items()}
                    print('COMPARE',json.dumps(evidence))
                except Exception as exc:print('UNAVAILABLE',label,path or '/',str(exc))
            after,_,_=get(BASE+'data/publication.json'+suffix,origin)
            print('STABLE_RECEIPT',label,before==after)
        except Exception as exc:print('UNAVAILABLE',label,str(exc))
    print('Evidence collection only; no production writes; absence of a comparable receipt is inconclusive.')

if __name__=='__main__':main()
