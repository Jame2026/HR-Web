#!/usr/bin/env python3
"""Keep useful scan locations and IDs without publishing source or secret matches."""
import json
import sys
from pathlib import Path


def summarize(kind, data):
    if kind == "semgrep":
        if not isinstance(data.get("results"), list) or not isinstance(data.get("errors"), list):
            raise ValueError("Invalid Semgrep report schema")
        return {
            "scanner": "semgrep",
            "findings": [
                {"rule": r["check_id"], "path": r["path"],
                 "line": r["start"]["line"], "severity": r["extra"]["severity"]}
                for r in data.get("results", [])
            ],
            "error_count": len(data.get("errors", [])),
            "errors": [
                {key: error.get(key) for key in ("type", "level", "path", "code")}
                for error in data["errors"]
            ],
        }
    if kind == "trivy":
        if not isinstance(data, dict) or type(data.get("SchemaVersion")) is not int or data["SchemaVersion"] < 1:
            raise ValueError("Invalid Trivy report schema")
        if data.get("ArtifactType") != "container_image" or not isinstance(data.get("ArtifactName"), str) or not data["ArtifactName"]:
            raise ValueError("Invalid Trivy report schema")
        results = data.get("Results", [])
        if not isinstance(results, list):
            raise ValueError("Invalid Trivy report schema")
        findings = []
        for result in results:
            for v in result.get("Vulnerabilities") or []:
                findings.append({k: v.get(k) for k in (
                    "VulnerabilityID", "PkgName", "InstalledVersion", "FixedVersion", "Severity")})
            for secret in result.get("Secrets") or []:
                findings.append({"rule": secret.get("RuleID"), "path": result.get("Target"),
                                 "line": secret.get("StartLine"), "severity": secret.get("Severity")})
        return {"scanner": "trivy", "findings": findings}
    raise ValueError("Unknown scanner")


if __name__ == "__main__":
    kind, source, destination = sys.argv[1:]
    data = json.loads(Path(source).read_text())
    Path(destination).write_text(json.dumps(summarize(kind, data), indent=2) + "\n")
