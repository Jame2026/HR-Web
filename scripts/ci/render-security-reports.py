#!/usr/bin/env python3
import argparse
import html
import json
from collections import Counter
from pathlib import Path
from typing import Any


SEVERITY_ORDER = {"BLOCKER": 0, "CRITICAL": 1, "HIGH": 2, "MAJOR": 3, "MEDIUM": 4, "MINOR": 5, "LOW": 6, "INFO": 7, "UNKNOWN": 8}


def load_json(path: Path) -> dict[str, Any]:
    if not path.is_file() or path.stat().st_size == 0:
        return {"_report_error": f"No report data was available at {path}."}
    try:
        with path.open(encoding="utf-8") as stream:
            data = json.load(stream)
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        return {"_report_error": f"Could not read {path}: {error}"}
    return data if isinstance(data, dict) else {}


def text(value: Any) -> str:
    if value is None or value == "":
        return "—"
    return html.escape(str(value))


def severity_badge(value: Any) -> str:
    severity = str(value or "UNKNOWN").upper()
    return f'<span class="badge severity-{html.escape(severity.lower())}">{html.escape(severity)}</span>'


def page(title: str, summary: str, body: str) -> str:
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{html.escape(title)}</title>
  <style>
    :root {{ color-scheme: light; --bg:#f5f6f8; --surface:#fff; --text:#172033; --muted:#667085; --border:#dfe3ea; }}
    * {{ box-sizing:border-box; }}
    body {{ margin:0; background:var(--bg); color:var(--text); font:14px/1.5 Inter,Arial,sans-serif; }}
    main {{ width:min(1440px,100%); margin:auto; padding:24px; }}
    h1 {{ margin:0 0 4px; font-size:26px; }}
    h2 {{ margin:28px 0 12px; font-size:18px; }}
    .summary {{ color:var(--muted); margin-bottom:20px; }}
    .cards {{ display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:8px; }}
    .card {{ background:var(--surface); border:1px solid var(--border); padding:12px; }}
    .card strong {{ display:block; font-size:22px; }}
    .card span {{ color:var(--muted); }}
    .table-wrap {{ overflow:auto; background:var(--surface); border:1px solid var(--border); }}
    table {{ width:100%; border-collapse:collapse; min-width:840px; }}
    th,td {{ padding:9px 10px; border-bottom:1px solid var(--border); text-align:left; vertical-align:top; }}
    th {{ position:sticky; top:0; background:#eef1f5; font-size:12px; text-transform:uppercase; letter-spacing:.04em; }}
    tr:last-child td {{ border-bottom:0; }}
    .badge {{ display:inline-block; padding:2px 7px; border-radius:999px; font-size:11px; font-weight:700; }}
    .severity-blocker,.severity-critical {{ background:#fee4e2; color:#b42318; }}
    .severity-high,.severity-major {{ background:#ffead5; color:#b54708; }}
    .severity-medium,.severity-minor {{ background:#fef0c7; color:#93370d; }}
    .severity-low,.severity-info {{ background:#d1fadf; color:#05603a; }}
    .severity-unknown {{ background:#eaecf0; color:#344054; }}
    a {{ color:#175cd3; }}
    .empty {{ padding:18px; color:var(--muted); background:var(--surface); border:1px solid var(--border); }}
    .alert {{ padding:12px; margin:0 0 16px; color:#b42318; background:#fee4e2; border:1px solid #fecdca; }}
    code {{ overflow-wrap:anywhere; }}
  </style>
</head>
<body><main><h1>{html.escape(title)}</h1><p class="summary">{html.escape(summary)}</p>{body}</main></body>
</html>
"""


def cards(counts: Counter[str]) -> str:
    ordered = sorted(counts.items(), key=lambda item: SEVERITY_ORDER.get(item[0], 99))
    return '<div class="cards">' + "".join(
        f'<div class="card"><strong>{count}</strong><span>{html.escape(label.title())}</span></div>'
        for label, count in ordered
    ) + "</div>"


def table(headers: list[str], rows: list[list[str]]) -> str:
    if not rows:
        return '<div class="empty">No findings in this section.</div>'
    head = "".join(f"<th>{html.escape(header)}</th>" for header in headers)
    body = "".join("<tr>" + "".join(f"<td>{cell}</td>" for cell in row) + "</tr>" for row in rows)
    return f'<div class="table-wrap"><table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>'


def render_sonar(input_dir: Path) -> str:
    gate_data = load_json(input_dir / "quality-gate.json")
    issue_data = load_json(input_dir / "issues.json")
    hotspot_data = load_json(input_dir / "security-hotspots.json")
    errors = [data["_report_error"] for data in (gate_data, issue_data, hotspot_data) if data.get("_report_error")]
    gate = gate_data.get("projectStatus", {})
    issues = issue_data.get("issues", [])
    hotspots = hotspot_data.get("hotspots", [])
    counts = Counter(str(issue.get("severity") or "UNKNOWN").upper() for issue in issues)

    gate_rows = [
        [
            text(condition.get("metricKey")),
            severity_badge(condition.get("status")),
            text(condition.get("actualValue")),
            text(condition.get("errorThreshold")),
        ]
        for condition in gate.get("conditions", [])
    ]
    issue_rows = [
        [
            severity_badge(issue.get("severity")),
            text(issue.get("type")),
            text(issue.get("message")),
            f"<code>{text(issue.get('component'))}:{text(issue.get('line'))}</code>",
            text(issue.get("rule")),
            text(issue.get("effort")),
        ]
        for issue in sorted(issues, key=lambda item: SEVERITY_ORDER.get(str(item.get("severity") or "UNKNOWN").upper(), 99))
    ]
    hotspot_rows = [
        [
            severity_badge(hotspot.get("vulnerabilityProbability")),
            text(hotspot.get("securityCategory")),
            text(hotspot.get("message")),
            f"<code>{text(hotspot.get('component'))}:{text(hotspot.get('line'))}</code>",
            text(hotspot.get("status")),
        ]
        for hotspot in hotspots
    ]
    body = (
        "".join(f'<div class="alert">{text(error)}</div>' for error in errors)
        + cards(counts)
        + f"<h2>Quality gate: {severity_badge(gate.get('status'))}</h2>"
        + table(["Metric", "Status", "Actual", "Threshold"], gate_rows)
        + f"<h2>Unresolved issues ({len(issues)})</h2>"
        + table(["Severity", "Type", "Message", "Location", "Rule", "Effort"], issue_rows)
        + f"<h2>Security hotspots ({len(hotspots)})</h2>"
        + table(["Probability", "Category", "Message", "Location", "Status"], hotspot_rows)
    )
    return page("SonarQube Security Report", "Quality gate, unresolved issues, and security hotspots.", body)


def render_trivy(input_file: Path) -> str:
    report = load_json(input_file)
    vulnerabilities: list[tuple[str, dict[str, Any]]] = []
    secrets: list[tuple[str, dict[str, Any]]] = []
    for result in report.get("Results", []):
        target = str(result.get("Target") or "Unknown target")
        vulnerabilities.extend((target, item) for item in result.get("Vulnerabilities") or [])
        secrets.extend((target, item) for item in result.get("Secrets") or [])

    counts = Counter(str(item.get("Severity") or "UNKNOWN").upper() for _, item in vulnerabilities)
    counts.update(str(item.get("Severity") or "UNKNOWN").upper() for _, item in secrets)
    vulnerability_rows = []
    for target, finding in sorted(vulnerabilities, key=lambda item: SEVERITY_ORDER.get(str(item[1].get("Severity") or "UNKNOWN").upper(), 99)):
        identifier = text(finding.get("VulnerabilityID"))
        url = str(finding.get("PrimaryURL") or "")
        linked_identifier = f'<a href="{html.escape(url, quote=True)}">{identifier}</a>' if url.startswith(("https://", "http://")) else identifier
        vulnerability_rows.append([
            severity_badge(finding.get("Severity")), linked_identifier, text(finding.get("PkgName")),
            text(finding.get("InstalledVersion")), text(finding.get("FixedVersion")), text(target), text(finding.get("Title")),
        ])
    secret_rows = [
        [
            severity_badge(finding.get("Severity")), text(finding.get("RuleID")), text(finding.get("Category")),
            text(finding.get("Title")), text(target), text(finding.get("StartLine")),
        ]
        for target, finding in secrets
    ]
    body = (
        (f'<div class="alert">{text(report["_report_error"])}</div>' if report.get("_report_error") else "")
        + cards(counts)
        + f"<h2>Vulnerabilities ({len(vulnerabilities)})</h2>"
        + table(["Severity", "ID", "Package", "Installed", "Fixed", "Target", "Title"], vulnerability_rows)
        + f"<h2>Secret findings ({len(secrets)})</h2>"
        + table(["Severity", "Rule", "Category", "Title", "Target", "Line"], secret_rows)
    )
    return page("Trivy Image Security Report", "High and critical image vulnerabilities and secret findings.", body)


def main() -> None:
    parser = argparse.ArgumentParser()
    subparsers = parser.add_subparsers(dest="report_type", required=True)
    sonar = subparsers.add_parser("sonar")
    sonar.add_argument("--input-dir", type=Path, required=True)
    sonar.add_argument("--output", type=Path, required=True)
    trivy = subparsers.add_parser("trivy")
    trivy.add_argument("--input", type=Path, required=True)
    trivy.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    rendered = render_sonar(args.input_dir) if args.report_type == "sonar" else render_trivy(args.input)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(rendered, encoding="utf-8")


if __name__ == "__main__":
    main()
