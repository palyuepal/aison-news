"""Research-only release gate. Input is a PRIVATE local batch, never commit it.
Generates an isolated staging directory; no deploy, network write, or Git operation."""
import argparse, hashlib, html, json, re, sys
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

BASE = "https://aison.hk/"
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
CATEGORIES = {"商業", "生產力", "創作", "教育", "科技", "醫療", "社會"}
PUBLIC = ("slug","title","sourceTitle","sourceUrl","sourceDate","edition","category","grade","summary","method","findings","limitations","hkBusiness","hkCreators","hkPublic","angle")
PROOFS = ("sourceVerified","numbersVerified","notRetracted","fullSiteReviewed","semanticDuplicateCleared","inferenceSeparated","publicationApproved")
def require(ok, msg):
    if not ok: raise ValueError(msg)
def load(p): return json.loads(p.read_text(encoding="utf-8"))
def norm(s): return re.sub(r"[^\w]", "", s.casefold())
def url_key(s):
    u=urlsplit(s)
    return (u.hostname or "").lower().removeprefix("www.")+u.path.rstrip("/").lower()
def date_value(s):
    require(isinstance(s,str) and bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}",s)), "Invalid date")
    return date.fromisoformat(s)
def news_inventory(root):
    files=[root/"content/news.json",root/"content/live.json",*sorted((root/"content/daily").glob("*.json"))]
    require(len(files)>2, "Incomplete DAILY archive")
    titles, urls=set(),set()
    digest=hashlib.sha256()
    for f in files:
        require(f.is_file(), "Missing source "+f.name)
        raw=f.read_bytes()
        digest.update(str(f.relative_to(root)).encode()+b"\0"+hashlib.sha256(raw).digest())
        rows=json.loads(raw)
        require(isinstance(rows,list) and bool(rows), "Invalid/empty source "+f.name)
        for n in rows:
            require(isinstance(n,dict) and isinstance(n.get("title"),str), "Invalid article record")
            titles.add(norm(n["title"]))
            candidates=[n.get("sourceUrl"), *(ref.get("url") for ref in n.get("references",[]) if isinstance(ref,dict))]
            urls.update(url_key(u) for u in candidates if isinstance(u,str) and u.startswith(("http://","https://")))
    # Editorial reviews, guides and other static pages are included in the attestation fingerprint.
    for p in sorted(root.glob("*.html")):
        if not p.name.startswith("research-") and p.name!="research.html":
            digest.update(p.name.encode()+b"\0"+hashlib.sha256(p.read_bytes()).digest())
    return titles,urls,digest.hexdigest()
def validate(batch,existing,titles,urls,fingerprint,now):
    require(isinstance(batch,list) and 1<=len(batch)<=3,"Only 1–3 approved items per release")
    require(now.weekday()==4,"Hong Kong Friday only")
    existing_slugs={r["slug"] for r in existing}
    existing_titles={norm(r["title"]) for r in existing}|titles
    existing_urls={url_key(r["sourceUrl"]) for r in existing}|urls
    result=[]
    edition=now.isoformat()
    require(not any(r.get("edition")==edition for r in existing),"Edition already released; review separately")
    for row in batch:
        require(isinstance(row,dict),"Invalid item")
        require(all(isinstance(row.get(k),str) and row[k].strip() for k in PUBLIC),"Missing public content")
        require(SLUG.fullmatch(row["slug"]) is not None and row["slug"] not in existing_slugs,"Duplicate/invalid slug")
        require(row["grade"] in ("A","B") and row["category"] in CATEGORIES,"Invalid evidence/category")
        score=row.get("score")
        require(type(score) is int and 80<=score<=100 and row.get("priority")=="P1","P1 threshold")
        require(row["edition"]==edition and 0<=(now-date_value(row["sourceDate"])).days<=30,"Invalid edition/source date")
        u=urlsplit(row["sourceUrl"])
        require(u.scheme=="https" and u.hostname and not u.username and not u.password and not u.fragment,"Invalid source URL")
        require(all(row.get(k) is True for k in PROOFS),"Missing independent editorial attestations")
        require(row.get("inventorySha256")==fingerprint,"Stale or missing dedupe inventory")
        require(isinstance(row.get("verificationNote"),str) and len(row["verificationNote"].strip())>=30,"Missing verification evidence")
        require(norm(row["title"]) not in existing_titles and url_key(row["sourceUrl"]) not in existing_urls,"Duplicate title/source")
        existing_slugs.add(row["slug"]);existing_titles.add(norm(row["title"]));existing_urls.add(url_key(row["sourceUrl"]))
        result.append({k:row[k] for k in PUBLIC})
    return result
def esc(s): return html.escape(s,quote=True)
def article(row):
    r={k:esc(v) for k,v in row.items()}
    url=BASE+"research-"+r["slug"]+".html"
    title=r["title"]+"｜AIson Research"
    sections=[("研究方法","method"),("核心發現","findings"),("證據可信度及限制","limitations"),("香港商戶（應用推論）","hkBusiness"),("香港創作者（應用推論）","hkCreators"),("香港普通人（應用推論）","hkPublic"),("編輯分析","angle")]
    content="".join(f'<section><h2>{label}</h2><p>{r[key]}</p></section>' for label,key in sections)
    return f'<!doctype html><html lang="zh-Hant-HK"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title><meta name="description" content="{r["summary"]}"><link rel="canonical" href="{url}"><meta property="og:type" content="article"><meta property="og:title" content="{title}"><meta property="og:description" content="{r["summary"]}"><meta property="og:url" content="{url}"><meta property="og:site_name" content="AIson"><meta property="og:locale" content="zh_HK"><meta property="og:image" content="{BASE}assets/icon-512.png"><meta name="twitter:card" content="summary"><link rel="stylesheet" href="/research.css"><script src="/theme.js" defer></script></head><body><header><nav class="research-nav"><a class="research-brand" href="/index.html">AIson</a><a href="/research.html">研究雷達</a><button id="themeToggle" type="button">切換主題</button></nav></header><main class="research-wrap research-main research-article"><p class="eyebrow">AIson RESEARCH · {r["edition"]} · {r["category"]}</p><h1>{r["title"]}</h1><p>{r["summary"]}</p><p class="meta">證據可信度：{r["grade"]} · 原始研究：{r["sourceDate"]}</p><p><a href="{r["sourceUrl"]}" rel="noopener noreferrer">{r["sourceTitle"]}</a></p>{content}<p><a href="/research.html">返回研究雷達</a> · <a href="/corrections.html">更正紀錄</a></p></main></body></html>\n'
def encode(rows): return json.dumps(rows,ensure_ascii=False,indent=2)+"\n"
def stage(root,batch_path,out):
    root=root.resolve();out=out.resolve();batch_path=batch_path.resolve()
    require(root not in batch_path.parents and batch_path!=root,"Keep private batch outside public repository")
    require(not out.exists() and root not in out.parents and out!=root,"Use a fresh staging directory outside repository")
    existing=load(root/"data/research-published.json")
    require(isinstance(existing,list),"Invalid public inventory")
    titles,urls,fingerprint=news_inventory(root)
    new=validate(load(batch_path),existing,titles,urls,fingerprint,datetime.now(ZoneInfo("Asia/Hong_Kong")).date())
    # Render everything before creating output. Only allowlisted public fields survive.
    artifacts={f'research-{r["slug"]}.html':article(r) for r in new}
    artifacts["data/research-published.json"]=encode(existing+new)
    out.mkdir(parents=True)
    for name,value in artifacts.items():
        p=out/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(value,encoding="utf-8")
    receipt={name:hashlib.sha256(value.encode()).hexdigest() for name,value in artifacts.items()}
    (out/"research-receipt.json").write_text(encode(receipt),encoding="utf-8")
    return receipt
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    parser.add_argument("--inventory",action="store_true")
    parser.add_argument("--batch",type=Path)
    parser.add_argument("--out",type=Path)
    args=parser.parse_args()
    try:
        if args.inventory: print(news_inventory(args.root)[2]);return
        require(args.batch is not None and args.out is not None,"Private batch and isolated output required")
        print(encode(stage(args.root,args.batch,args.out)))
    except (ValueError,OSError,KeyError,TypeError) as e:
        print("RESEARCH BLOCKED: "+str(e),file=sys.stderr);sys.exit(1)
if __name__=="__main__": main()
