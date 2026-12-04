#!/usr/bin/env python3
"""Extract immutable, passed browser attachments and native records from exact CI ZIPs.

Usage: python3 tools/extract-release-evidence.py BROWSER.zip NATIVE.zip OUTDIR
  --commit SHA --run RUN --browser-artifact ID --native-artifact ID
  --browser-sha256 HEX --native-sha256 HEX

The caller must verify run/head/deployment status on GitHub separately.
Never overwrite an existing snapshot or convert software evidence into board evidence.
"""
import argparse
import base64
import hashlib
import io
import json
import re
from pathlib import Path
from zipfile import ZipFile

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("browser", type=Path); p.add_argument("native", type=Path)
p.add_argument("out", type=Path)
p.add_argument("--commit", required=True); p.add_argument("--run", type=int, required=True)
p.add_argument("--browser-artifact", type=int, required=True)
p.add_argument("--native-artifact", type=int, required=True)
p.add_argument("--browser-sha256", required=True); p.add_argument("--native-sha256", required=True)
a = p.parse_args()
sha = lambda b: hashlib.sha256(b).hexdigest()
for path, expected in [(a.browser, a.browser_sha256), (a.native, a.native_sha256)]:
    if sha(path.read_bytes()) != expected:
        raise SystemExit(f"Archive digest mismatch: {path.name}")
if a.out.exists():
    raise SystemExit("Refuse to overwrite an existing evidence snapshot")
files = {}
payloads = {}

def keep(name, raw, source):
    if name in files or not re.fullmatch(r"[A-Za-z0-9_.-]+\.json", name):
        raise ValueError(f"Duplicate or invalid evidence name: {name}")
    doc = json.loads(raw)
    if isinstance(doc, dict):
        if "commit" in doc and doc["commit"] != a.commit:
            raise ValueError(f"Commit mismatch: {name}")
        if doc.get("physicalBoardTested", False) or doc.get("physical", False):
            raise ValueError(f"Unexpected physical evidence: {name}")
    payloads[name] = raw
    files[name] = {"sha256": sha(raw), "bytes": len(raw),
                   "records": len(doc.get("records", [])) if isinstance(doc, dict) else len(doc),
                   "source": source}

with ZipFile(a.browser) as archive:
    html = archive.read("playwright-report/index.html")
    match = re.search(rb"data:application/zip;base64,([A-Za-z0-9+/=]+)", html)
    if not match:
        raise ValueError("Missing Playwright report data")
    with ZipFile(io.BytesIO(base64.b64decode(match.group(1)))) as report:
        stats = json.loads(report.read("report.json"))["stats"]
        if not stats["ok"] or stats["unexpected"] or stats["flaky"]:
            raise ValueError("Browser report is not an all-passed qualification")
        for name in report.namelist():
            if name == "report.json":
                continue
            data = json.loads(report.read(name))
            spec = data["fileName"].removesuffix(".spec.js")
            for test in data["tests"]:
                for result in test["results"]:
                    if result["status"] != "passed":
                        continue
                    for attachment in result["attachments"]:
                        kind = attachment["name"]
                        if not kind.endswith(".json") or not isinstance(attachment.get("body"), str):
                            continue
                        if kind == "origin-denial-evidence.json":
                            target = f"origin-denial-{spec}-{test['projectName']}.json"
                            doc = json.loads(attachment["body"])
                            if not doc["originDenied"] or doc["servedAfterDenial"] or doc["requiredAssetAttempts"] or doc["outsideOriginRequests"]:
                                raise ValueError(f"Origin denial not qualified: {target}")
                        elif kind.endswith("-learner-journey.json") or kind in {"wired-layout.json", "qualification-inventory.json"}:
                            target = f"{kind[:-5]}-{test['projectName']}.json"
                        else:
                            target = kind
                        keep(target, attachment["body"].encode(), {
                            "artifact": a.browser_artifact, "spec": data["fileName"],
                            "project": test["projectName"], "test": test["title"],
                            "attachment": kind
                        })

with ZipFile(a.native) as archive:
    for name in archive.namelist():
        if name.endswith("-results.json"):
            keep(Path(name).name, archive.read(name),
                 {"artifact": a.native_artifact, "entry": name})

for essential in ["offline-starter-challenge-matrix.json", "offline-source-diagnostics.json",
                  "course-layout-audit.json", "artifact-downloads.json", "course-native-results.json",
                  "arm-native-results.json", "candidate-results.json", "assembly-candidate-results.json"]:
    if essential not in files:
        raise ValueError(f"Missing required record: {essential}")
a.out.mkdir(parents=True)
for name, raw in payloads.items():
    (a.out / name).write_bytes(raw)
provenance = {
    "commit": a.commit, "workflowRun": a.run,
    "browserArtifact": a.browser_artifact, "nativeArtifact": a.native_artifact,
    "archiveSha256": {"browser": a.browser_sha256, "native": a.native_sha256},
    "browserStats": stats, "offlineScope": "Verified release cache, Chromium context offline AND independent origin denial",
    "physicalBoardTested": False, "files": files
}
(a.out / "provenance.json").write_text(json.dumps(provenance, indent=2) + "\n")
print(f"Archived {len(files)} original JSON records from exact artifact bytes")
