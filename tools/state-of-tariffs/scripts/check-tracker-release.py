#!/usr/bin/env python3
"""Fail if the tracker's public data release is not the vintage this tool runs on.

The "detailed data" button (DETAILED_DATA_URL in app.js) links to the
tariff-rate-tracker repo's releases/latest. Nothing publishes that release
automatically, so it can fall behind: from July to December 2026 the page ran
on newer tracker vintages while the download stayed at 2026-07-24-09.

This compares data/model-meta.json's provenance.tracker_vintage with the asset
name of the tracker's latest release (tariff-rate-tracker_<vintage>.zip). On a
mismatch, cut the release in the tracker repo:

    scripts/publish_github_release.sh <vintage> <tag> [--scenarios a,b] --publish

Stdlib only. Uses GH_TOKEN / GITHUB_TOKEN when set (avoids the anonymous API
rate limit on shared CI runners).
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

TRACKER_REPO = "Budget-Lab-Yale/tariff-rate-tracker"
ASSET_PREFIX = "tariff-rate-tracker_"
ASSET_SUFFIX = ".zip"
MODEL_META = Path(__file__).resolve().parent.parent / "data" / "model-meta.json"


def fail(message: str) -> None:
    print(f"::error::{message}", file=sys.stderr)
    sys.exit(1)


def latest_release() -> dict:
    request = urllib.request.Request(
        f"https://api.github.com/repos/{TRACKER_REPO}/releases/latest",
        headers={"Accept": "application/vnd.github+json", "User-Agent": "tracker-release-check"},
    )
    token = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if token:
        request.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response)
    except (urllib.error.URLError, TimeoutError) as error:
        fail(f"Could not read the latest {TRACKER_REPO} release: {error}")


def main() -> None:
    tool_vintage = json.loads(MODEL_META.read_text(encoding="utf-8"))["provenance"]["tracker_vintage"]

    release = latest_release()
    released = [
        asset["name"][len(ASSET_PREFIX) : -len(ASSET_SUFFIX)]
        for asset in release["assets"]
        if asset["name"].startswith(ASSET_PREFIX) and asset["name"].endswith(ASSET_SUFFIX)
    ]
    if len(released) != 1:
        fail(
            f"Latest {TRACKER_REPO} release ({release['tag_name']}) should hold exactly one "
            f"{ASSET_PREFIX}<vintage>{ASSET_SUFFIX} asset; found {len(released)}."
        )

    if released[0] != tool_vintage:
        fail(
            f"State of Tariffs runs on tracker vintage {tool_vintage}, but the detailed-data "
            f"download ({TRACKER_REPO} release {release['tag_name']}) is vintage {released[0]}. "
            f"Publish the matching release from the tracker repo: "
            f"scripts/publish_github_release.sh {tool_vintage} <tag> --publish"
        )
    print(f"state-of-tariffs: tracker release OK ({release['tag_name']} = vintage {tool_vintage})")


if __name__ == "__main__":
    main()
