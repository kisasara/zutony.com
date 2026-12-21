#!/usr/bin/env python3
"""One-time interactive helper to obtain a Yahoo OAuth2 refresh token.

Supports both:
  - Public / Installed Applications (Client ID only, using PKCE S256)
  - Confidential / Web Applications (Client ID + Client Secret)

Usage:
  python3 scripts/yahoo_auth_setup.py

Then save the printed secrets in GitHub -> Settings -> Secrets -> Actions.
"""

from __future__ import annotations

import base64
import hashlib
import secrets
import urllib.parse

import requests


def _generate_pkce_pair() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(64)[:96]
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")
    return verifier, challenge


def main() -> int:
    print("Yahoo Fantasy Basketball OAuth Setup")
    print("1. Open https://developer.yahoo.com/apps/create/")
    print("   - Public / Installed App (Client ID only, PKCE) OR Web App (Client ID + Secret)")
    print("   - Redirect URI: oob")
    print("   - API Permissions: Fantasy Sports (Read)")
    print()

    client_id = input("Enter Yahoo Client ID: ").strip()
    client_secret = input("Enter Yahoo Client Secret (leave blank if public/installed app): ").strip()
    redirect_uri = input("Redirect URI [oob]: ").strip() or "oob"

    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
    }

    code_verifier = ""
    if not client_secret:
        code_verifier, code_challenge = _generate_pkce_pair()
        params["code_challenge"] = code_challenge
        params["code_challenge_method"] = "S256"

    auth_url = (
        "https://api.login.yahoo.com/oauth2/request_auth?"
        + urllib.parse.urlencode(params)
    )
    print("\nOpen this URL in your browser and authorize your Yahoo account:\n")
    print(auth_url)
    print()

    code = input("Paste the authorization code shown by Yahoo: ").strip()

    payload = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "grant_type": "authorization_code",
        "code": code,
    }
    if client_secret:
        payload["client_secret"] = client_secret
    else:
        payload["code_verifier"] = code_verifier

    res = requests.post(
        "https://api.login.yahoo.com/oauth2/get_token",
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        data=payload,
        timeout=30,
    )

    if res.status_code != 200:
        print(f"\nError ({res.status_code}): {res.text}")
        return 1

    tokens = res.json()
    print("\nSuccess! Add these secrets in GitHub -> Settings -> Secrets -> Actions:\n")
    print(f"  YAHOO_CLIENT_ID={client_id}")
    if client_secret:
        print(f"  YAHOO_CLIENT_SECRET={client_secret}")
    print(f"  YAHOO_REFRESH_TOKEN={tokens['refresh_token']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
