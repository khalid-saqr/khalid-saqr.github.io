#!/usr/bin/env python3
"""Material qualification: immutable baseline, per-page coverage, prototype, multi-theme render audit.
No production traffic. Existing check_browser.py remains the functional regression gate."""
import hashlib, json, threading, sys
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
DESIGN=ROOT/".github/design"
OUT=ROOT/"release-previews"/"material"
OUT.mkdir(parents=True,exist_ok=True)
MANIFEST=json.loads((DESIGN/"protected-baseline.json").read_text())
PAGES=sorted(p for p in ROOT.rglob("index.html") if not {".git","node_modules","release-previews"}.intersection(p.relative_to(ROOT).parts))
EXPECTED_PAPER={"light":"rgb(239, 242, 242)","dark":"rgb(18, 25, 8)"}
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
def git_blob(p):
    b=p.read_bytes()
    return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def check_source():
    failures=[]
    for f,sha in MANIFEST["files"].items():
        p=ROOT/f
        if not p.is_file() or git_blob(p)!=sha: failures.append(f)
    canonical={p.relative_to(ROOT).as_posix() for p in PAGES}
    baseline={p for p in MANIFEST["files"] if p.endswith("index.html")}
    if canonical!=baseline: failures.append({"unexpected":sorted(canonical-baseline),"missing":sorted(baseline-canonical)})
    for p in PAGES:
        h=p.read_text(encoding="utf-8")
        if "/assets/css/editorial.css" not in h and "/assets/css/main.css" not in h: failures.append({"no shared stylesheet":str(p.relative_to(ROOT))})
    return failures
def bounds(page):
    return page.evaluate("({w:document.documentElement.scrollWidth,c:document.documentElement.clientWidth})")
def main():
    source=check_source()
    if source:
        print("MATERIAL_SOURCE_FAILURE="+json.dumps(source))
        return 1
    print("MATERIAL_SOURCE="+json.dumps({"protected_files":len(MANIFEST["files"]),"canonical_pages":len(PAGES),"issues":[]}),flush=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}/"
    problems=[];errors=[];a11y=[];renders=0;prototypes=0
    chosen={"","biography/","research/","explore/","works/","ar/","knowledge/blood-flow-turbulence/","tools/calculators/reynolds/","research/papers/85135267892/","connections/","research/citations/","ar/knowledge/"}
    try:
      with sync_playwright() as p:
        browser=p.chromium.launch()
        for mode in ("light","dark"):
          for width,height in ((1440,900),(768,1024),(390,844),(320,800)):
            context=browser.new_context(viewport={"width":width,"height":height},color_scheme=mode,reduced_motion="reduce")
            context.add_init_script(f"try{{localStorage.setItem('ks-appearance','{mode}')}}catch{{}}")
            page=context.new_page()
            page.on("pageerror",lambda err:errors.append(str(err)))
            page.route("**/*",lambda route:route.continue_() if route.request.url.startswith(base) else route.abort())
            page.goto(base+".github/design/material-prototype.html")
            page.locator("#mode").select_option(mode)
            assert bounds(page)["w"]<=bounds(page)["c"]+2
            assert page.locator("body").evaluate("(e)=>getComputedStyle(e).backgroundColor")==EXPECTED_PAPER[mode]
            page.locator("button.primary").focus()
            assert page.locator("button.primary").evaluate("(e)=>getComputedStyle(e).outlineStyle")!="none"
            page.locator("details summary").click()
            assert page.locator("details").get_attribute("open") is not None
            page.screenshot(path=str(OUT/f"prototype-{mode}-{width}.jpg"),type="jpeg",quality=85)
            prototypes+=1
            for path in PAGES:
                route=path.relative_to(ROOT).as_posix().removesuffix("index.html")
                try:
                    page.goto(base+route,wait_until="load")
                    page.locator("main h1").first.wait_for(state="visible")
                    size=bounds(page);renders+=1
                    if size["w"]>size["c"]+2:problems.append({"route":route,"width":width,"mode":mode,"overflow":size})
                    actual=page.locator("body").evaluate("(e)=>getComputedStyle(e).backgroundColor")
                    if actual!=EXPECTED_PAPER[mode]:problems.append({"route":route,"mode":mode,"expected":EXPECTED_PAPER[mode],"actual":actual})
                    if page.locator("header.site-header .nav-inner").count()!=1:problems.append({"route":route,"shell":"missing"})
                    if width==1440:
                        page.add_script_tag(path=str(ROOT/"node_modules/axe-core/axe.min.js"))
                        result=page.evaluate("async()=>await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})")
                        for v in result["violations"]:
                            a11y.append({"route":route,"mode":mode,"rule":v["id"],"impact":v["impact"],"count":len(v["nodes"]),"nodes":[{"target":n["target"],"summary":n.get("failureSummary")} for n in v["nodes"][:3]]})
                    if route in chosen and width in (1440,390):
                        page.screenshot(path=str(OUT/f"{route.strip('/').replace('/','-') or 'home'}-{mode}-{width}.jpg"),type="jpeg",quality=85,full_page=False)
                except Exception as err:
                    problems.append({"route":route,"mode":mode,"width":width,"error":str(err)[:600]})
            context.close()
            print(f"MATERIAL_PROGRESS mode={mode} width={width} renders={renders} issues={len(problems)} axe={len(a11y)}",flush=True)
        # Appearance persistence and system mode are independently tested on representative routes.
        for scheme in ("light","dark"):
            context=browser.new_context(viewport={"width":390,"height":844},color_scheme=scheme)
            page=context.new_page();page.goto(base)
            page.locator("#site-appearance").select_option("system")
            assert page.locator("body").evaluate("(e)=>getComputedStyle(e).backgroundColor")==EXPECTED_PAPER[scheme]
            other="dark" if scheme=="light" else "light"
            page.locator("#site-appearance").select_option(other)
            page.goto(base+"ar/")
            assert page.locator("#site-appearance").input_value()==other
            assert page.locator("body").evaluate("(e)=>getComputedStyle(e).backgroundColor")==EXPECTED_PAPER[other]
            context.close()
        browser.close()
    finally:
      server.shutdown();server.server_close()
      report={"protected_files":len(MANIFEST["files"]),"pages":len(PAGES),"rendered":renders,"prototypes":prototypes,"issues":problems,"accessibility":a11y,"javascript_errors":errors}
      (OUT/"audit.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
      print("MATERIAL_AUDIT="+json.dumps({**report,"accessibility":a11y[:12],"issues":problems[:12],"javascript_errors":errors[:12]},ensure_ascii=False),flush=True)
    return bool(problems or a11y or errors or renders!=len(PAGES)*8 or prototypes!=8)
if __name__=="__main__":sys.exit(main())
