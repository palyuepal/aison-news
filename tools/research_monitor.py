"""Read-only verification of FINAL research deployment artifacts.

The receipt must be computed from the actual final build output, not the
staging source. Caller owns the trusted receipt and persistent state; neither
belongs in a public repository unless already intentionally public.
"""
import argparse, hashlib, json, re, sys, time, os, tempfile
from pathlib import Path
from urllib.request import Request, build_opener, HTTPRedirectHandler
from xml.etree import ElementTree
from urllib.parse import urlsplit

ALLOWED=re.compile(r"(?:research(?:-[a-z0-9]+(?:-[a-z0-9]+)*)?\.html|data/research-published\.json|research\.css|research\.js|sitemap\.xml)")
HEX=re.compile(r"[0-9a-f]{64}")
MAX_BYTES=8*1024*1024

def validate_receipt(receipt):
    if not isinstance(receipt,dict) or not receipt:
        raise ValueError("Empty receipt")
    if not all(isinstance(k,str) and ALLOWED.fullmatch(k) and isinstance(v,str) and HEX.fullmatch(v) for k,v in receipt.items()):
        raise ValueError("Invalid receipt entry")
    if not {"research.html","data/research-published.json","sitemap.xml"} <= receipt.keys():
        raise ValueError("Incomplete final artifact receipt")
    return receipt

def hash_payload(path, data):
    if path=="sitemap.xml":
        # DAILY/LIVE independently change the sitemap. Hash only Research URLs.
        try:root=ElementTree.fromstring(data)
        except ElementTree.ParseError as exc:raise ValueError("Invalid sitemap") from exc
        locations=[]
        for node in root.findall("{*}url/{*}loc"):
            u=urlsplit(node.text or "")
            if u.scheme=="https" and u.hostname=="aison.hk" and re.fullmatch(r"/research(?:-[a-z0-9]+(?:-[a-z0-9]+)*)?\\.html",u.path):
                locations.append(u.path)
        if "/research.html" not in locations or len(locations)!=len(set(locations)):
            raise ValueError("Missing Research hub or duplicate sitemap entry")
        data=json.dumps(sorted(locations),separators=(",",":")).encode()
    return hashlib.sha256(data).hexdigest()

class SameOriginRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        u=urlsplit(newurl)
        if u.scheme!="https" or u.hostname!="aison.hk" or u.username or u.password:
            raise ValueError("Unexpected redirect origin")
        return super().redirect_request(req,fp,code,msg,headers,newurl)

def receipt_from_artifact(root):
    root=root.resolve()
    names=["research.html","data/research-published.json","research.css","research.js","sitemap.xml"]
    rows=json.loads((root/"data/research-published.json").read_text(encoding="utf-8"))
    if not isinstance(rows,list):raise ValueError("Invalid published inventory")
    for row in rows:
        slug=row.get("slug")
        if not isinstance(slug,str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*",slug):raise ValueError("Invalid slug")
        names.append("research-"+slug+".html")
    if len(names)!=len(set(names)):raise ValueError("Duplicate article")
    result={}
    for name in names:
        p=(root/name).resolve()
        if root not in p.parents:raise ValueError("Artifact escape")
        if p.stat().st_size>MAX_BYTES:raise ValueError("Artifact too large")
        result[name]=hash_payload(name,p.read_bytes())
    return validate_receipt(result)

def fetch_public(path):
    # No arbitrary endpoint, secrets, cookies or redirects off the approved origin.
    req=Request("https://aison.hk/"+path,headers={"Cache-Control":"no-cache","User-Agent":"AIson-Research-Integrity/1.0","Accept-Encoding":"identity"})
    with build_opener(SameOriginRedirect()).open(req,timeout=10) as response:
        actual=urlsplit(response.geturl())
        if actual.scheme!="https" or actual.hostname!="aison.hk" or response.status!=200:
            raise ValueError("Unexpected deployment response")
        data=response.read(MAX_BYTES+1)
        if len(data)>MAX_BYTES:raise ValueError("Artifact too large")
        return data

def check(receipt, fetch=fetch_public, attempts=3, pause=10, sleeper=time.sleep):
    validate_receipt(receipt)
    if type(attempts) is not int or not 1<=attempts<=5 or not 0<=pause<=30:
        raise ValueError("Invalid retry limits")
    bad=[]
    for attempt in range(1,attempts+1):
        bad=[]
        for path,want in sorted(receipt.items()):
            try:
                if hash_payload(path,fetch(path))!=want:bad.append(path)
            except (OSError,ValueError,TimeoutError):bad.append(path)
        if not bad:return [],attempt
        if attempt<attempts:sleeper(pause)
    return bad,attempts

def transition(receipt,bad,old):
    # Stable incident per expected release, even when the failing path changes.
    release=hashlib.sha256(json.dumps(receipt,sort_keys=True,separators=(",",":")).encode()).hexdigest()
    if bad:
        event="failure" if old.get("incident")!=release else "suppressed"
        return {"incident":release,"failedPaths":bad},event
    return {"incident":None,"failedPaths":[]},"recovered" if old.get("incident") else "healthy"

def write_state(path,state):
    path.parent.mkdir(parents=True,exist_ok=True)
    fd,name=tempfile.mkstemp(dir=path.parent,prefix=".research-monitor-")
    try:
        with os.fdopen(fd,"w",encoding="utf-8") as f:
            json.dump(state,f);f.flush();os.fsync(f.fileno())
        os.replace(name,path)
    finally:
        if os.path.exists(name):os.unlink(name)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--artifact",type=Path)
    p.add_argument("--receipt",type=Path)
    p.add_argument("--state",type=Path)
    args=p.parse_args()
    try:
        if args.artifact:
            print(json.dumps(receipt_from_artifact(args.artifact),indent=2));return
        if not args.receipt or not args.state:raise ValueError("Receipt and external persistent state required")
        repo=Path(__file__).resolve().parents[1]
        if args.state.resolve()==repo or repo in args.state.resolve().parents:raise ValueError("Keep monitor state outside repo")
        receipt=validate_receipt(json.loads(args.receipt.read_text()))
        old=json.loads(args.state.read_text()) if args.state.exists() else {}
        if not isinstance(old,dict):raise ValueError("Invalid state")
        bad,attempts=check(receipt)
        state,event=transition(receipt,bad,old)
        write_state(args.state,state)
        print(json.dumps({"event":event,"attempts":attempts,"failedPaths":bad}))
        sys.exit(1 if bad else 0)
    except (OSError,ValueError,KeyError,TypeError) as exc:
        print("RESEARCH MONITOR BLOCKED: "+str(exc),file=sys.stderr);sys.exit(2)

if __name__=="__main__":main()
