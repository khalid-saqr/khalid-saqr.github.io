"""Submit site sitemaps or export authorized Search Console query/page metrics.
Credentials must be supplied through the environment; exports stay local.
"""
import argparse
import csv
import json
import os
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen
from urllib.error import URLError
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

BASE="https://khalid-saqr.github.io/"
API="https://www.googleapis.com/webmasters/v3/sites/"
PROPERTY=os.environ.get("GSC_SITE_URL") or BASE

def session(write=False):
    secret=os.environ.get("GSC_SERVICE_ACCOUNT_JSON")
    if not secret:
        raise SystemExit("Configure GSC_SERVICE_ACCOUNT_JSON in the environment.")
    scope="https://www.googleapis.com/auth/webmasters"+("" if write else ".readonly")
    credentials=service_account.Credentials.from_service_account_info(json.loads(secret),scopes=[scope])
    return AuthorizedSession(credentials)

def checked(response, operation):
    if response.ok:
        return response
    # Do not log headers, credentials, access tokens or unrelated property data.
    try:
        error = response.json().get("error", {})
        reasons = [e.get("reason", "") for e in error.get("errors", [])]
        reasons += [e.get("reason", "") for e in error.get("details", []) if isinstance(e, dict)]
        message = str(error.get("message", ""))[:800]
        print(f"{operation}: HTTP {response.status_code}; reasons={reasons}; message={message}", flush=True)
    except (ValueError, AttributeError, TypeError):
        print(f"{operation}: HTTP {response.status_code}; non-JSON error response", flush=True)
    response.raise_for_status()

def submit():
    with session(True) as s:
        # First check the exact property. A verified owner may already have access.
        endpoint = API+quote(PROPERTY,safe="")
        response = s.get(endpoint, timeout=30)
        permission = response.json().get("permissionLevel") if response.ok else None
        if permission not in ("siteOwner", "siteFullUser"):
            if not response.ok:
                try:
                    error = response.json().get("error", {})
                    print("Property lookup:", response.status_code, str(error.get("message",""))[:800], flush=True)
                    reasons = [e.get("reason","") for e in error.get("details",[]) if isinstance(e,dict)]
                    if "SERVICE_DISABLED" in reasons or response.status_code == 401:
                        checked(response,"Property lookup")
                except ValueError:
                    pass
            # Register only the already configured, fixed public site, not other properties.
            if PROPERTY != BASE:
                raise SystemExit("Unexpected property; registration not attempted.")
            registration = s.put(endpoint, timeout=30)
            if not registration.ok:
                try:
                    checked(registration, "Register verified property")
                except Exception:
                    # Registration may be unnecessary; check effective permissions again.
                    pass
            else:
                print("Property registration HTTP", registration.status_code, flush=True)
            result = checked(s.get(endpoint, timeout=30), "Read property after registration").json()
            permission = result.get("permissionLevel")
        print(f"Configured property: {PROPERTY}; permission: {permission or 'not listed'}", flush=True)
        if permission not in ("siteOwner", "siteFullUser"):
            raise SystemExit("Search Console has not granted write access to the configured property.")
        failed = []
        for name in ("sitemap.xml","sitemap-resources.xml","feed.xml",
                     "cerebro/sitemap.xml","cerebro/sitemap-images.xml","cerebro/feed.xml"):
            if name.startswith("cerebro/"):
                try:
                    with urlopen(BASE+name,timeout=20) as live:
                        if live.status!=200: raise ValueError("not live")
                except (URLError,TimeoutError,ValueError) as exc:
                    print(f"Deferred {name}: public endpoint not yet verified ({exc}).")
                    continue
            url=API+quote(PROPERTY,safe="")+"/sitemaps/"+quote(BASE+name,safe="")
            try:
                response=checked(s.put(url,timeout=30), "Submit "+name)
                print(f"Submitted {name}: HTTP {response.status_code}", flush=True)
                detail=checked(s.get(url,timeout=30), "Read submission "+name).json()
                print("Sitemap status: "+json.dumps({k:detail.get(k) for k in ("path","isPending","lastSubmitted","lastDownloaded","errors","warnings","contents")}), flush=True)
            except Exception as exc:
                print(f"Submission or status verification failed for {name}: {type(exc).__name__}", flush=True)
                failed.append(name)
        if failed:
            raise SystemExit("Failed submission/status checks: "+", ".join(failed))

def export(args):
    output=Path(args.output).expanduser().resolve()
    root=Path(__file__).resolve().parents[1]
    if root==output or root in output.parents:
        raise SystemExit("Choose an output outside the public website repository.")
    query={"startDate":args.start,"endDate":args.end,"dimensions":["query","page"],"type":"web","dataState":"final","rowLimit":25000,
           "dimensionFilterGroups":[{"filters":[{"dimension":"page","operator":"contains","expression":BASE}]}]}
    if args.country:query["dimensionFilterGroups"][0]["filters"].append({"dimension":"country","operator":"equals","expression":args.country.lower()})
    if args.device:query["dimensionFilterGroups"][0]["filters"].append({"dimension":"device","operator":"equals","expression":args.device.upper()})
    url=API+quote(PROPERTY,safe="")+"/searchAnalytics/query"
    with session() as s, output.open("w",encoding="utf-8",newline="") as f:
        fields=["query","page","clicks","impressions","ctr","position"]
        writer=csv.DictWriter(f,fieldnames=fields);writer.writeheader()
        start=0
        while True:
            response=s.post(url,json={**query,"startRow":start},timeout=60)
            response.raise_for_status()
            rows=response.json().get("rows",[])
            for row in rows:
                keys=row["keys"]
                if keys[1].startswith(BASE):
                    writer.writerow(dict(query=keys[0],page=keys[1],**{k:row[k] for k in fields[2:]}))
            if len(rows)<query["rowLimit"]:break
            start+=len(rows)
    print("Search Console export saved locally. The API may omit low-volume or anonymized queries.")

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest="command",required=True)
    sub.add_parser("submit")
    exp=sub.add_parser("export");exp.add_argument("--start",required=True);exp.add_argument("--end",required=True);exp.add_argument("--output",required=True)
    exp.add_argument("--country",help="Three-letter country code, e.g. egy")
    exp.add_argument("--device",choices=["desktop","mobile","tablet"])
    args=parser.parse_args()
    submit() if args.command=="submit" else export(args)

if __name__=="__main__":main()
