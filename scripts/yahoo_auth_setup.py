#!/usr/bin/env python3
"""One-time interactive helper to obtain a Yahoo OAuth2 refresh token.

Usage:
  python3 scripts/yahoo_auth_setup.py

Then save the printed YAHOO_CLIENT_ID, YAHOO_CLIENT_SECRET, and
YAHOO_REFRESH_TOKEN as GitHub Actions secrets in kisasara/zutony.com.
"""

from __future__ import annotations

import urllib.parse
import requests


def main() -> int:
    print("Yahoo Fantasy Basketball OAuth Setup")
    print("1. Create an app at https://developer.yahoo.com/apps/create/")
    print("   - Application Type: Installed Application (or Web Application)")
    print("   - Redirect URI: oob")
    print("   - API Permissions: Fantasy Sports (Read)")
    print()

    client_id = input("Enter Yahoo Client ID: ").strip()
    client_secret = input("Enter Yahoo Client Secret: ").strip()

    auth_url = (
        "https://api.login.yahoo.com/oauth2/request_auth?"
        + urllib.parse.urlencode(
            {
                "client_id": client_id,
                "redirect_uri": "oob",
                "response_type": "code",
            }
        )
    )
    print("\nOpen this URL in your browser and authorize your Yahoo account:\n")
    print(auth_url)
    print()

    code = input("Paste the authorization code shown by Yahoo: ").strip()

    res = requests.post(
        "https://api.login.yahoo.com/oauth2/get_token",
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        data={
            "client_id": client_id,
            "client_secret": client_secret,
            "redirect_uri": "oob",
            "grant_type": "authorization_code",
            "code": code,
        },
        timeout=30,
    )

    if res.status_code != 200:
        print(f"\nError ({res.status_code}): {res.text}")
        return 1

    tokens = res.json()
    print("\nSuccess! Add these three secrets in GitHub -> Settings -> Secrets -> Actions:\n")
    print(f"  YAHOO_CLIENT_ID={client_id}")
    print(f"  YAHOO_CLIENT_SECRET={client_secret}")
    print(f"  YAHOO_REFRESH_TOKEN={tokens['refresh_token']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
