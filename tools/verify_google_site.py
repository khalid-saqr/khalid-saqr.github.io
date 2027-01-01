"""Verify the configured service account for this exact public URL-prefix property."""
import json
import os
import re
from urllib.request import urlopen
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

BASE = "https://khalid-saqr.github.io/"
API = "https://www.googleapis.com/siteVerification/v1"
def main():
    if (os.environ.get("GSC_SITE_URL") or BASE) != BASE:
        raise SystemExit("Unexpected property; no verification attempted.")
    credentials = service_account.Credentials.from_service_account_info(
        json.loads(os.environ["GSC_SERVICE_ACCOUNT_JSON"]),
        scopes=["https://www.googleapis.com/auth/siteverification.verify_only"])
    site = {"type": "SITE", "identifier": BASE}
    with AuthorizedSession(credentials) as session:
        response = session.post(API+"/token", json={"site":site,"verificationMethod":"FILE"}, timeout=30)
        if not response.ok:
            print("Verification token request HTTP", response.status_code)
            response.raise_for_status()
        token = response.json()["token"]
        if not re.fullmatch(r"google[a-zA-Z0-9_-]+\.html", token):
            raise SystemExit("Unexpected verification token format.")
        content = "google-site-verification: "+token
        # Only the public HTML verification token is emitted, never the credential.
        print("PUBLIC_VERIFICATION_FILENAME="+token, flush=True)
        print("PUBLIC_VERIFICATION_CONTENT="+content, flush=True)
        try:
            with urlopen(BASE+token, timeout=20) as live:
                published = live.read().decode().strip() == content
        except (OSError, ValueError):
            published = False
        if not published:
            raise SystemExit("Publish the public verification file at the site root, then rerun.")
        response = session.post(API+"/webResource", params={"verificationMethod":"FILE"}, json={"site":site}, timeout=30)
        if not response.ok:
            print("Ownership verification HTTP", response.status_code)
            response.raise_for_status()
        print("Google verified service-account ownership for the configured URL-prefix property.")
    from search_console import session
    from urllib.parse import quote
    with session(True) as client:
        response=client.put("https://www.googleapis.com/webmasters/v3/sites/"+quote(BASE,safe=""),timeout=30)
        response.raise_for_status()
        print("Search Console property registration HTTP",response.status_code)
if __name__ == "__main__":
    main()
