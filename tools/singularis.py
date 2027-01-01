"""Render or verify distributed public discovery enrichment from the reviewed index."""
import argparse
import html
import json
import re
from urllib.parse import quote
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
BASE="https://khalid-saqr.github.io/"
def load(p): return json.loads((ROOT/p).read_text(encoding="utf-8"))
def esc(x): return html.escape(str(x),quote=True)
def render(r,src,authors,n,c,old):
    def schema(m):
        j=json.loads(m.group(2))
        a=j["mainEntity"]
        a["keywords"]=n["keywords"]
        a["author"]=[{"@type":"Person","@id":BASE+("#khalid-saqr" if id=="23567148300" else "collaborations/#a-"+id),"name":"Khalid M. Saqr" if id=="23567148300" else authors[id]} for id in src["authorIds"]]
        return m.group(1)+json.dumps(j,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")+m.group(3)
    out=re.sub(r'(<script type="application/ld\+json">)(.*?)(</script>)',schema,old,flags=re.S)
    out=re.sub(r'<meta name="citation_(?:title|author|publication_date|journal_title|doi)" content="[^"]*">',"",out)
    tags=[("title",r["title"])]+[("author","Khalid M. Saqr" if id=="23567148300" else authors[id]) for id in src["authorIds"]]+[("publication_date",r["year"]),("journal_title",src["venue"])]
    if r["doi"]: tags.append(("doi",r["doi"]))
    out=out.replace("</head>","".join(f'<meta name="citation_{k}" content="{esc(v)}">' for k,v in tags)+"</head>",1)
    out=re.sub(r'<section id="scientific-discovery">.*?</section>',"",out,flags=re.S)
    mentions=r["conceptMentions"]
    if c or mentions:
        section='<section id="scientific-discovery"><h2>'+esc(c["question"] if c else "Scientific discovery context")+'</h2>'
        if c:
            section+="<p>"+esc(c["finding"])+"</p><p><strong>Scope and limits:</strong> "+esc(c["limit"])+"</p><p><strong>Transferable expertise:</strong> "+esc(c["capability"])+". Methodological relevance is not proof of product validation or commercial performance.</p>"
            section+='<p><a href="/'+esc(c["guide"])+'">Explore related scientific context</a>'+''.join(' · <a href="'+esc(url)+'">'+esc(name)+'</a>' for name,url in c["related"])+'</p>'
        if mentions:
            section+="<p><strong>Concepts mentioned in the publication metadata:</strong> "+" · ".join(map(esc,mentions))+".</p><p class=\"small\">Terminology from the title, abstract or keyword fields; a mention does not necessarily indicate method use or original contribution.</p>"
        assert "</article></main>" in out
        out=out.replace("</article></main>",section+"</section></article></main>",1)
    return out

def check_publication_evidence(r,node,page):
    """Check reviewed contribution passages and directed citations against their public records."""
    if "contributions" not in r:
        return
    prefix=BASE+"research/papers/"+r["id"]+"/#contribution-"
    assert r["attribution"]==("sole-authored" if len(r["authorIds"])==1 else "collaborative"),r["id"]
    assert page.count('<section id="research-contributions">')==1,r["id"]
    section=page.split('<section id="research-contributions">',1)[1].split("</section>",1)[0]
    anchors=[c["anchor"] for c in r["contributions"]]
    assert anchors and len(anchors)==len(set(anchors)),r["id"]
    schema=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',page,re.S).group(1))["mainEntity"]
    assert schema["@id"]==node["@id"]==r["entityId"],r["id"]
    for c in r["contributions"]:
        assert c["status"] in ("author-reported","record-note"),r["id"]
        assert c["label"] and c["statement"] and c["scope"],r["id"]
        assert section.count('id="'+esc(c["anchor"])+'"')==1,r["id"]
        assert esc(c["statement"]) in section and esc(c["scope"]) in section,r["id"]
        for n in (node,schema):
            subjects=n.get("subjectOf",[])
            subjects=subjects if isinstance(subjects,list) else [subjects]
            cid=prefix+c["anchor"].removeprefix("contribution-")
            hits=[x for x in subjects if isinstance(x,dict) and x.get("@id")==cid]
            if c["status"]=="author-reported":
                assert len(hits)==1 and hits[0]["description"]==c["statement"]+" Scope: "+c["scope"],r["id"]
                assert hits[0]["about"]=={"@id":r["entityId"]},r["id"]
            else:
                assert not hits,r["id"]
    dois=set()
    for c in r["citingWorks"]:
        assert c["relationship"]=="citation" and c["source"]=="Crossref deposited bibliography",r["id"]
        u="https://doi.org/"+quote(c["doi"],safe="/:-._;()")
        assert u not in dois and 'href="'+esc(u)+'"' in section and esc(c["title"]) in section,r["id"]
        dois.add(u)
        for n in (node,schema):
            rev=n.get("@reverse",{}).get("citation",[])
            rev=rev if isinstance(rev,list) else [rev]
            hits=[x for x in rev if isinstance(x,dict) and x.get("@id")==u]
            assert len(hits)==1 and hits[0]["name"]==c["title"] and hits[0]["datePublished"]==str(c["year"]),r["id"]

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--check",action="store_true")
    args=p.parse_args()
    cat=load("data/research-catalogue.json")
    index=load("data/scientific-discovery.json")
    records={r["id"]:r for r in cat["records"]}
    rows={r["id"]:r for r in index["publications"]}
    assert set(rows)==set(records) and len(rows)==len(index["publications"])
    graph={n["@id"]:n for n in load("graph/knowledge.json")["@graph"]}
    authors={a["id"]:a["name"] for a in cat["authors"]}
    cases={c["publicationId"]:c for c in index["cases"]}
    for c in cases.values():
        assert records[c["publicationId"]]["doi"].lower()==c["doi"] and c["limit"] and (ROOT/c["guide"]/"index.html").is_file()
    for c in index["concepts"]:
        assert set(c["publicationIds"])=={id for id,r in rows.items() if c["name"] in r["conceptMentions"]}
    for v in index["ventures"]:
        assert v["basis"] and all(id in rows for id in v["caseIds"])
    changed=[]
    for id,r in rows.items():
        src=records[id]
        assert (r["title"],r["year"],r["authorIds"])==(src["title"],src["year"],src["authorIds"])
        n=graph[r["entityId"]]
        assert set(r["conceptMentions"])<=set(n["keywords"])
        path=ROOT/"research"/"papers"/id/"index.html"
        old=path.read_text(encoding="utf-8")
        check_publication_evidence(r,n,old)
        new=render(r,src,authors,n,cases.get(id),old)
        if new!=old:
            changed.append(id)
            if not args.check: path.write_text(new,encoding="utf-8")
    if args.check and changed: raise SystemExit("Stale projections: "+", ".join(changed))
    # Reciprocal links are inserted only on the existing, relevant guides.
    guides={}
    for c in cases.values(): guides.setdefault(c["guide"],[]).append(c)
    for guide,items in guides.items():
        path=ROOT/guide/"index.html"
        old=path.read_text(encoding="utf-8")
        new=re.sub(r'<section class="semantic-index-entry" id="singularis-case-evidence">.*?</section>',"",old,flags=re.S)
        section='<section class="semantic-index-entry" id="singularis-case-evidence"><h2>Evidence from published research</h2><ul>'
        for c in items:
            section+='<li><a href="/research/papers/'+esc(c["publicationId"])+'/">'+esc(c["question"])+'</a> — '+esc(c["finding"])+' '+esc(c["limit"])+'</li>'
        section+="</ul></section>"
        assert "</main>" in new
        new=new.replace("</main>",section+"</main>",1)
        if args.check and old!=new: raise SystemExit("Stale guide: "+guide)
        if not args.check and old!=new: path.write_text(new,encoding="utf-8")
    print(f"Processed {len(rows)} papers; {len(changed)} changes; {len(cases)} cases; {len(guides)} guides.")
if __name__=="__main__": main()
