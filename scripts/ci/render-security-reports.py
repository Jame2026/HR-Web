#!/usr/bin/env python3
import argparse
import html
import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urlparse


SEVERITY_ORDER = {
    "BLOCKER": 0,
    "CRITICAL": 1,
    "HIGH": 2,
    "MAJOR": 3,
    "MEDIUM": 4,
    "MINOR": 5,
    "LOW": 6,
    "INFO": 7,
    "UNKNOWN": 8,
}
SONAR_STATUS_LABELS = {"OK": "PASSED", "ERROR": "FAILED", "NONE": "NOT COMPUTED"}
TRIVY_SEVERITIES = ("CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN")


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


def dictionary_list(value: Any) -> list[dict[str, Any]]:
    if not isinstance(value, list):
        return []
    return [item for item in value if isinstance(item, dict)]


def load_summary(path: Path) -> dict[str, str]:
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except (OSError, UnicodeError):
        return {}
    summary: dict[str, str] = {}
    for line in lines:
        key, separator, value = line.partition("=")
        if separator and key.strip():
            summary[key.strip()] = value.strip()
    return summary


def safe_http_url(value: Any) -> Optional[str]:
    candidate = str(value or "").strip()
    parsed = urlparse(candidate)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        return None
    return html.escape(candidate, quote=True)


def safe_https_url(value: Any) -> Optional[str]:
    candidate = str(value or "").strip()
    parsed = urlparse(candidate)
    if parsed.scheme != "https" or not parsed.netloc:
        return None
    return html.escape(candidate, quote=True)


def sonar_status_badge(value: Any) -> str:
    status = str(value or "UNKNOWN").upper()
    label = SONAR_STATUS_LABELS.get(status, status)
    status_class = {"OK": "passed", "ERROR": "failed", "NONE": "unknown"}.get(status, "unknown")
    return f'<span class="status-badge status-{status_class}">{html.escape(label)}</span>'


def normalized_severity(value: Any) -> str:
    severity = str(value or "UNKNOWN").upper()
    return severity if severity in SEVERITY_ORDER else "UNKNOWN"


def normalized_trivy_severity(value: Any) -> str:
    severity = str(value or "UNKNOWN").upper()
    return severity if severity in TRIVY_SEVERITIES else "UNKNOWN"


def severity_badge(value: Any) -> str:
    severity = normalized_severity(value)
    return f'<span class="badge severity-{html.escape(severity.lower())}">{html.escape(severity)}</span>'


def integer(value: Any, fallback: int) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return fallback


def sonar_metric_label(value: Any) -> str:
    metric = str(value or "Unknown metric").replace("_", " ")
    return html.escape(metric.title())


def sonar_failure_rule(condition: dict[str, Any]) -> str:
    comparator = str(condition.get("comparator") or "").upper()
    symbol = {"GT": ">", "LT": "<", "EQ": "=", "NE": "≠"}.get(comparator, comparator)
    threshold = text(condition.get("errorThreshold"))
    return f"{html.escape(symbol)} {threshold}".strip() if symbol else threshold


def sonar_issue_type(value: Any) -> str:
    issue_type = str(value or "Unknown").replace("_", " ")
    return html.escape(issue_type.title())


def sonar_component(value: Any) -> str:
    component = str(value or "")
    return text(component.split(":", 1)[-1] if ":" in component else component)


def sonar_table(caption: str, headers: list[str], rows: list[list[str]], empty_message: str) -> str:
    if not rows:
        return f'<div class="empty-state">{html.escape(empty_message)}</div>'
    head = "".join(f'<th scope="col">{html.escape(header)}</th>' for header in headers)
    body = "".join("<tr>" + "".join(f"<td>{cell}</td>" for cell in row) + "</tr>" for row in rows)
    return (
        f'<div class="sonar-table-wrap" role="region" aria-label="{html.escape(caption, quote=True)}" tabindex="0">'
        f'<table><caption class="sr-only">{html.escape(caption)}</caption>'
        f"<thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>"
    )


def sonar_card(value: Any, label: str, detail: str, tone: str = "neutral") -> str:
    return (
        f'<div class="metric-card metric-{html.escape(tone)}">'
        f'<strong>{text(value)}</strong><span>{html.escape(label)}</span><small>{html.escape(detail)}</small></div>'
    )


def sonar_page(project_name: str, commit: str, dashboard_url: Optional[str], body: str) -> str:
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    dashboard_link = (
        f'<a class="dashboard-link" href="{dashboard_url}" rel="noreferrer">Open in SonarQube</a>'
        if dashboard_url
        else ""
    )
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Code Quality Report — {html.escape(project_name)}</title>
  <style>
    :root {{
      color-scheme: light;
      --background: #eef1f5;
      --surface: #ffffff;
      --surface-subtle: #f8fafc;
      --foreground: #20242c;
      --muted-foreground: #526071;
      --border: #d7dee8;
      --primary: #1d4ed8;
      --primary-foreground: #ffffff;
      --destructive: #b42318;
      --destructive-surface: #fef3f2;
      --success: #067647;
      --success-surface: #ecfdf3;
      --warning: #9a3412;
      --warning-surface: #fff7ed;
    }}
    * {{ box-sizing: border-box; }}
    html {{ background: var(--background); }}
    body {{
      margin: 0;
      overflow-x: clip;
      background: var(--background);
      color: var(--foreground);
      font: 14px/1.55 Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    }}
    main {{ width: min(1180px, 100%); margin: 0 auto; padding: 40px 20px; }}
    h1, h2 {{ font-family: "Segoe UI", ui-sans-serif, system-ui, sans-serif; }}
    h1 {{ margin: 0; font-size: clamp(24px, 4vw, 32px); line-height: 1.2; letter-spacing: -0.02em; }}
    h2 {{ margin: 0; font-size: 18px; line-height: 1.3; }}
    code {{
      padding: 2px 6px;
      border-radius: 4px;
      background: var(--surface-subtle);
      font: 12px/1.5 ui-monospace, "SFMono-Regular", Consolas, monospace;
      overflow-wrap: anywhere;
    }}
    .sr-only {{
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }}
    .report-header {{
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 24px;
      margin-bottom: 24px;
    }}
    .report-meta {{ display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: 8px; color: var(--muted-foreground); }}
    .dashboard-link {{
      display: inline-flex;
      min-height: 44px;
      align-items: center;
      padding: 8px 16px;
      border: 1px solid var(--primary);
      border-radius: 6px;
      color: var(--primary);
      font-weight: 700;
      text-decoration: none;
      white-space: nowrap;
      cursor: pointer;
    }}
    .dashboard-link:hover {{ background: var(--surface); }}
    .dashboard-link:focus-visible,
    .sonar-table-wrap:focus-visible {{ outline: 2px solid var(--primary); outline-offset: 2px; }}
    .gate {{
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 20px 24px;
      margin-bottom: 24px;
      border: 1px solid var(--border);
      border-left: 6px solid var(--muted-foreground);
      border-radius: 8px;
      background: var(--surface);
    }}
    .gate-passed {{ border-left-color: var(--success); }}
    .gate-failed {{ border-left-color: var(--destructive); }}
    .gate strong {{ display: block; margin-bottom: 2px; font-size: 16px; }}
    .gate p {{ margin: 0; color: var(--muted-foreground); }}
    .status-badge,
    .badge {{
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 28px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.03em;
      white-space: nowrap;
    }}
    .status-passed {{ background: var(--success-surface); color: var(--success); }}
    .status-failed {{ background: var(--destructive-surface); color: var(--destructive); }}
    .status-unknown,
    .severity-unknown {{ background: var(--surface-subtle); color: var(--muted-foreground); }}
    .severity-blocker,
    .severity-critical {{ background: var(--destructive-surface); color: var(--destructive); }}
    .severity-high,
    .severity-major {{ background: var(--warning-surface); color: var(--warning); }}
    .severity-medium,
    .severity-minor {{ background: var(--surface-subtle); color: var(--warning); }}
    .severity-low,
    .severity-info {{ background: var(--success-surface); color: var(--success); }}
    .section {{ margin-bottom: 24px; }}
    .section-header {{ display: flex; align-items: baseline; justify-content: space-between; gap: 16px; margin-bottom: 12px; }}
    .section-header p {{ margin: 0; color: var(--muted-foreground); }}
    .panel {{ padding: 20px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); }}
    .metrics {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(168px, 1fr)); gap: 12px; }}
    .metric-card {{ min-width: 0; padding: 16px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); }}
    .metric-card strong {{ display: block; color: var(--foreground); font-size: 28px; line-height: 1.15; }}
    .metric-card span {{ display: block; margin-top: 4px; font-weight: 700; }}
    .metric-card small {{ display: block; margin-top: 2px; color: var(--muted-foreground); }}
    .metric-success strong {{ color: var(--success); }}
    .metric-warning strong {{ color: var(--warning); }}
    .metric-destructive strong {{ color: var(--destructive); }}
    .two-column {{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }}
    .two-column table {{ min-width: 0; }}
    .sonar-table-wrap {{ overflow: auto; border: 1px solid var(--border); border-radius: 6px; }}
    table {{ width: 100%; min-width: 720px; border-collapse: collapse; }}
    th,
    td {{ padding: 12px 16px; border-bottom: 1px solid var(--border); text-align: left; vertical-align: top; }}
    th {{
      background: var(--surface-subtle);
      color: var(--muted-foreground);
      font-size: 11px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }}
    tbody tr:last-child td {{ border-bottom: 0; }}
    .number {{ display: block; text-align: right; font-variant-numeric: tabular-nums; }}
    .empty-state {{ padding: 24px; border: 1px solid var(--border); border-radius: 6px; color: var(--muted-foreground); background: var(--surface-subtle); }}
    .alert {{ padding: 12px 16px; margin-bottom: 16px; border: 1px solid var(--border); border-radius: 6px; }}
    .alert-error {{ border-color: var(--destructive); color: var(--destructive); background: var(--destructive-surface); }}
    .alert-info {{ color: var(--muted-foreground); background: var(--surface); }}
    footer {{ padding-top: 8px; color: var(--muted-foreground); text-align: center; }}
    @media (max-width: 760px) {{
      main {{ padding: 24px 16px; }}
      .report-header {{ display: grid; gap: 16px; }}
      .dashboard-link {{ width: 100%; justify-content: center; }}
      .gate {{ align-items: flex-start; padding: 16px; }}
      .two-column {{ grid-template-columns: 1fr; gap: 16px; }}
      .section-header {{ display: grid; gap: 4px; }}
      .panel {{ padding: 16px; }}
    }}
    @media print {{
      body {{ background: var(--surface); }}
      main {{ width: 100%; padding: 0; }}
      .dashboard-link {{ display: none; }}
      .section,
      .metric-card,
      .panel {{ break-inside: avoid; }}
    }}
  </style>
</head>
<body>
  <main>
    <header class="report-header">
      <div>
        <h1>Code Quality Report — {html.escape(project_name)}</h1>
        <div class="report-meta">
          <span>Commit: {html.escape(commit)}</span>
          <span>Generated: {generated_at}</span>
        </div>
      </div>
      {dashboard_link}
    </header>
    {body}
    <footer>Generated from SonarQube scan data · For internal use</footer>
  </main>
</body>
</html>
"""


def render_sonar(input_dir: Path) -> str:
    gate_data = load_json(input_dir / "quality-gate.json")
    issue_data = load_json(input_dir / "issues.json")
    hotspot_data = load_json(input_dir / "security-hotspots.json")
    summary = load_summary(input_dir / "summary.txt")
    errors = [data["_report_error"] for data in (gate_data, issue_data, hotspot_data) if data.get("_report_error")]
    gate = gate_data.get("projectStatus", {})
    gate = gate if isinstance(gate, dict) else {}
    issues = dictionary_list(issue_data.get("issues"))
    hotspots = dictionary_list(hotspot_data.get("hotspots"))
    if "issues" in issue_data and not isinstance(issue_data.get("issues"), list):
        errors.append("The SonarQube issues response did not contain a valid issues list.")
    if "hotspots" in hotspot_data and not isinstance(hotspot_data.get("hotspots"), list):
        errors.append("The SonarQube hotspot response did not contain a valid hotspots list.")

    severity_counts = Counter(str(issue.get("severity") or "UNKNOWN").upper() for issue in issues)
    type_counts = Counter(str(issue.get("type") or "UNKNOWN").upper() for issue in issues)
    issue_total = max(len(issues), integer(issue_data.get("total"), len(issues)))
    hotspot_paging = hotspot_data.get("paging", {})
    hotspot_paging = hotspot_paging if isinstance(hotspot_paging, dict) else {}
    hotspot_total = max(len(hotspots), integer(hotspot_paging.get("total"), len(hotspots)))
    gate_status = str(gate.get("status") or "UNKNOWN").upper()
    gate_class = {"OK": "passed", "ERROR": "failed"}.get(gate_status, "unknown")
    gate_description = {
        "OK": "All configured quality conditions passed.",
        "ERROR": "One or more quality conditions failed. Review the details below.",
        "NONE": "No quality gate was computed for this analysis.",
    }.get(gate_status, "Quality gate status was unavailable in the scan data.")

    gate_rows = [
        [
            sonar_metric_label(condition.get("metricKey")),
            sonar_failure_rule(condition),
            text(condition.get("actualValue")),
            sonar_status_badge(condition.get("status")),
        ]
        for condition in dictionary_list(gate.get("conditions"))
    ]
    issue_rows = [
        [
            severity_badge(issue.get("severity")),
            sonar_issue_type(issue.get("type")),
            text(issue.get("message")),
            f"<code>{sonar_component(issue.get('component'))}</code>",
            f'<span class="number">{text(issue.get("line"))}</span>',
            f"<code>{text(issue.get('rule'))}</code>",
            text(issue.get("effort")),
        ]
        for issue in sorted(
            issues,
            key=lambda item: SEVERITY_ORDER.get(
                str(item.get("severity") or "UNKNOWN").upper(),
                99,
            ),
        )
    ]
    hotspot_rows = [
        [
            severity_badge(hotspot.get("vulnerabilityProbability")),
            sonar_issue_type(hotspot.get("securityCategory")),
            text(hotspot.get("message")),
            f"<code>{sonar_component(hotspot.get('component'))}</code>",
            f'<span class="number">{text(hotspot.get("line"))}</span>',
            text(hotspot.get("status")),
        ]
        for hotspot in hotspots
    ]

    file_findings: dict[str, dict[str, Any]] = {}
    for issue in issues:
        component = str(issue.get("component") or "Unknown file")
        file_name = component.split(":", 1)[-1] if ":" in component else component
        severity = str(issue.get("severity") or "UNKNOWN").upper()
        finding = file_findings.setdefault(file_name, {"count": 0, "severity": severity})
        finding["count"] += 1
        if SEVERITY_ORDER.get(severity, 99) < SEVERITY_ORDER.get(str(finding["severity"]), 99):
            finding["severity"] = severity
    file_rows = [
        [
            f"<code>{text(file_name)}</code>",
            f'<span class="number">{finding["count"]}</span>',
            severity_badge(finding["severity"]),
        ]
        for file_name, finding in sorted(
            file_findings.items(),
            key=lambda item: (-int(item[1]["count"]), SEVERITY_ORDER.get(str(item[1]["severity"]), 99), item[0]),
        )[:10]
    ]

    severity_rows = [
        [severity_badge(severity), f'<span class="number">{count}</span>']
        for severity, count in sorted(severity_counts.items(), key=lambda item: SEVERITY_ORDER.get(item[0], 99))
    ]
    type_rows = [
        [sonar_issue_type(issue_type), f'<span class="number">{count}</span>']
        for issue_type, count in sorted(type_counts.items())
    ]
    issue_data_available = not issue_data.get("_report_error") and isinstance(issue_data.get("issues"), list)
    hotspot_data_available = not hotspot_data.get("_report_error") and isinstance(hotspot_data.get("hotspots"), list)
    issue_count_value: Any = issue_total if issue_data_available else None
    hotspot_count_value: Any = hotspot_total if hotspot_data_available else None
    cards_html = "".join([
        sonar_card(
            issue_count_value,
            "Unresolved issues",
            "Total reported by SonarQube",
            "neutral" if not issue_data_available else "destructive" if issue_total else "success",
        ),
        sonar_card(
            type_counts.get("BUG", 0) if issue_data_available else None,
            "Bugs",
            "Loaded unresolved findings",
            "neutral" if not issue_data_available else "destructive" if type_counts.get("BUG") else "success",
        ),
        sonar_card(
            type_counts.get("VULNERABILITY", 0) if issue_data_available else None,
            "Vulnerabilities",
            "Loaded unresolved findings",
            "neutral" if not issue_data_available else "destructive" if type_counts.get("VULNERABILITY") else "success",
        ),
        sonar_card(
            type_counts.get("CODE_SMELL", 0) if issue_data_available else None,
            "Code smells",
            "Loaded unresolved findings",
            "neutral" if not issue_data_available else "warning" if type_counts.get("CODE_SMELL") else "success",
        ),
        sonar_card(
            hotspot_count_value,
            "Security hotspots",
            "Awaiting review",
            "neutral" if not hotspot_data_available else "warning" if hotspot_total else "success",
        ),
    ])

    pagination_alerts = []
    if issue_total > len(issues):
        pagination_alerts.append(f"Showing {len(issues)} of {issue_total} unresolved issues returned by SonarQube.")
    if hotspot_total > len(hotspots):
        pagination_alerts.append(f"Showing {len(hotspots)} of {hotspot_total} security hotspots returned by SonarQube.")
    alert_html = "".join(f'<div class="alert alert-error" role="alert">{text(error)}</div>' for error in errors)
    alert_html += "".join(f'<div class="alert alert-info">{text(message)}</div>' for message in pagination_alerts)

    gate_section = (
        f'<section class="gate gate-{gate_class}" aria-label="Quality gate status">'
        + sonar_status_badge(gate_status)
        + "<div><strong>Quality Gate: "
        + html.escape(SONAR_STATUS_LABELS.get(gate_status, gate_status))
        + f"</strong><p>{html.escape(gate_description)}</p></div></section>"
    )
    overview_section = (
        '<section class="section"><div class="section-header"><h2>Overall code</h2>'
        '<p>Current unresolved findings</p></div>'
        f'<div class="metrics">{cards_html}</div></section>'
    )
    gate_conditions_section = (
        '<section class="section panel"><div class="section-header"><h2>Quality gate conditions</h2>'
        '<p>Failure rules and measured values</p></div>'
        + sonar_table(
            "Quality gate conditions",
            ["Condition", "Fails when", "Actual", "Status"],
            gate_rows,
            "No quality gate conditions were returned.",
        )
        + "</section>"
    )
    breakdown_section = (
        '<div class="two-column section">'
        + '<section class="panel"><div class="section-header"><h2>Issues by severity</h2></div>'
        + sonar_table(
            "Issues by severity",
            ["Severity", "Loaded issues"],
            severity_rows,
            "No unresolved issues were returned.",
        )
        + "</section>"
        + '<section class="panel"><div class="section-header"><h2>Issues by type</h2></div>'
        + sonar_table("Issues by type", ["Type", "Loaded issues"], type_rows, "No unresolved issues were returned.")
        + "</section></div>"
    )
    issues_section = (
        '<section class="section panel"><div class="section-header"><h2>Unresolved issues</h2>'
        + f"<p>Showing {len(issues)} of {issue_total}</p></div>"
        + sonar_table(
            "Unresolved issues",
            ["Severity", "Type", "Message", "File", "Line", "Rule", "Effort"],
            issue_rows,
            "No unresolved issues were returned.",
        )
        + "</section>"
    )
    files_section = (
        '<section class="section panel"><div class="section-header"><h2>Files needing attention</h2>'
        '<p>Top 10 by loaded issue count</p></div>'
        + sonar_table(
            "Files needing attention",
            ["File", "Loaded issues", "Highest severity"],
            file_rows,
            "No files need attention based on the loaded findings.",
        )
        + "</section>"
    )
    hotspots_section = (
        '<section class="section panel"><div class="section-header"><h2>Security hotspots</h2>'
        + f"<p>Showing {len(hotspots)} of {hotspot_total}</p></div>"
        + sonar_table(
            "Security hotspots",
            ["Probability", "Category", "Message", "File", "Line", "Status"],
            hotspot_rows,
            "No security hotspots awaiting review were returned.",
        )
        + "</section>"
    )
    body = "".join([
        alert_html,
        gate_section,
        overview_section,
        gate_conditions_section,
        breakdown_section,
        issues_section,
        files_section,
        hotspots_section,
    ])
    project_name = summary.get("project") or "SonarQube project"
    commit = (summary.get("commit") or "Unavailable")[:12]
    return sonar_page(project_name, commit, safe_http_url(summary.get("dashboard")), body)


def trivy_table(caption: str, headers: list[str], rows: list[str], empty_message: str) -> str:
    if not rows:
        return f'<div class="empty-state">{html.escape(empty_message)}</div>'
    head = "".join(f'<th scope="col">{html.escape(header)}</th>' for header in headers)
    return (
        f'<div class="trivy-table-wrap" role="region" aria-label="{html.escape(caption, quote=True)}" tabindex="0">'
        f'<table><caption class="sr-only">{html.escape(caption)}</caption>'
        f"<thead><tr>{head}</tr></thead><tbody>{''.join(rows)}</tbody></table></div>"
    )


def trivy_filter_card(severity: str, count: int) -> str:
    severity_class = severity.lower()
    return (
        f'<button class="filter-card filter-{severity_class}" type="button" '
        f'data-filter-severity="{severity}" aria-pressed="false">'
        f'<strong>{count}</strong><span>{html.escape(severity.title())}</span></button>'
    )


def trivy_page(counts: Counter[str], target_sections: list[str], errors: list[str]) -> str:
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    total_findings = sum(counts.values())
    cards_html = "".join(trivy_filter_card(severity, counts.get(severity, 0)) for severity in TRIVY_SEVERITIES)
    alerts = "".join(
        f'<div class="alert alert-error" role="alert">{text(error)}</div>'
        for error in errors
    )
    targets_html = "".join(target_sections) or (
        '<div class="empty-state">No scan targets were returned.</div>'
    )
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Trivy Security Report</title>
  <style>
    :root {{
      color-scheme: light;
      --background: #f5f7fa;
      --surface: #ffffff;
      --surface-subtle: #f3f4f6;
      --foreground: #1f2937;
      --muted-foreground: #526071;
      --border: #d7dee8;
      --primary: #1d4ed8;
      --destructive: #b42318;
      --destructive-surface: #fef3f2;
      --high: #9a3412;
      --high-surface: #fff7ed;
      --medium: #854d0e;
      --medium-surface: #fefce8;
      --low: #1d4ed8;
      --low-surface: #eff6ff;
      --positive: #047857;
    }}
    * {{ box-sizing: border-box; }}
    html {{ background: var(--background); }}
    body {{
      margin: 0;
      overflow-x: clip;
      background: var(--background);
      color: var(--foreground);
      font: 14px/1.55 Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    }}
    main {{ width: min(1100px, 100%); margin: 0 auto; padding: 32px 24px; }}
    h1,
    h2 {{ font-family: "Segoe UI", ui-sans-serif, system-ui, sans-serif; }}
    h1 {{ margin: 0; font-size: clamp(24px, 4vw, 30px); line-height: 1.2; letter-spacing: -0.02em; }}
    h2 {{ margin: 0; font-size: 16px; }}
    code {{
      font: 12px/1.5 ui-monospace, "SFMono-Regular", Consolas, monospace;
      overflow-wrap: anywhere;
    }}
    .sr-only {{
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }}
    .report-header {{ margin-bottom: 24px; }}
    .report-meta {{ display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: 8px; color: var(--muted-foreground); }}
    .filters {{ display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; margin-bottom: 8px; }}
    .filter-card {{
      min-height: 88px;
      padding: 12px 16px;
      border: 1px solid var(--border);
      border-top: 4px solid var(--muted-foreground);
      border-radius: 8px;
      background: var(--surface);
      color: var(--foreground);
      font: inherit;
      text-align: left;
      cursor: pointer;
    }}
    .filter-card strong {{ display: block; font-size: 28px; line-height: 1.15; }}
    .filter-card span {{
      display: block;
      margin-top: 4px;
      color: var(--muted-foreground);
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }}
    .filter-card:hover {{ background: var(--surface-subtle); }}
    .filter-critical {{ border-top-color: var(--destructive); color: var(--destructive); }}
    .filter-critical strong {{ color: var(--destructive); }}
    .filter-high {{ border-top-color: var(--high); color: var(--high); }}
    .filter-high strong {{ color: var(--high); }}
    .filter-medium {{ border-top-color: var(--medium); color: var(--medium); }}
    .filter-medium strong {{ color: var(--medium); }}
    .filter-low {{ border-top-color: var(--low); color: var(--low); }}
    .filter-low strong {{ color: var(--low); }}
    .filter-unknown {{ color: var(--muted-foreground); }}
    .filter-card[aria-pressed="true"] {{ outline: 2px solid currentColor; outline-offset: 2px; }}
    .filter-card:focus-visible,
    .trivy-table-wrap:focus-visible,
    .finding-link:focus-visible {{ outline: 2px solid var(--primary); outline-offset: 2px; }}
    .filter-status {{ min-height: 24px; margin: 0 0 16px; color: var(--muted-foreground); }}
    .target {{ margin-bottom: 20px; overflow: hidden; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); }}
    .target-header {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 12px 16px;
      background: var(--foreground);
      color: var(--surface);
    }}
    .target-header code {{ font-size: 13px; word-break: break-all; }}
    .target-kind {{ color: var(--border); font-size: 12px; white-space: nowrap; }}
    .finding-section + .finding-section {{ border-top: 1px solid var(--border); }}
    .section-header {{ padding: 16px 16px 8px; }}
    .section-header p {{ margin: 4px 0 0; color: var(--muted-foreground); font-size: 12px; }}
    .trivy-table-wrap {{ overflow: auto; }}
    table {{ width: 100%; min-width: 760px; border-collapse: collapse; }}
    th,
    td {{ padding: 10px 14px; border-top: 1px solid var(--border); text-align: left; vertical-align: top; }}
    th {{
      background: var(--surface-subtle);
      color: var(--muted-foreground);
      font-size: 11px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }}
    .monospace {{ font: 12px/1.5 ui-monospace, "SFMono-Regular", Consolas, monospace; }}
    .finding-link {{ display: inline-flex; min-height: 44px; align-items: center; color: var(--primary); cursor: pointer; }}
    .badge {{
      display: inline-flex;
      min-height: 28px;
      align-items: center;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.03em;
      white-space: nowrap;
    }}
    .severity-critical,
    .severity-blocker {{ background: var(--destructive-surface); color: var(--destructive); }}
    .severity-high,
    .severity-major {{ background: var(--high-surface); color: var(--high); }}
    .severity-medium,
    .severity-minor {{ background: var(--medium-surface); color: var(--medium); }}
    .severity-low,
    .severity-info {{ background: var(--low-surface); color: var(--low); }}
    .severity-unknown {{ background: var(--surface-subtle); color: var(--muted-foreground); }}
    .empty-state {{ padding: 20px 16px; color: var(--positive); background: var(--surface); }}
    .alert {{ padding: 12px 16px; margin-bottom: 16px; border: 1px solid var(--border); border-radius: 6px; }}
    .alert-error {{ border-color: var(--destructive); color: var(--destructive); background: var(--destructive-surface); }}
    footer {{ padding-top: 8px; color: var(--muted-foreground); font-size: 12px; text-align: center; }}
    [hidden] {{ display: none !important; }}
    @media (max-width: 760px) {{
      main {{ padding: 24px 16px; }}
      .filters {{ grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }}
      .filter-card {{ min-height: 76px; }}
      .target-header {{ align-items: flex-start; flex-direction: column; gap: 4px; }}
      .target-kind {{ white-space: normal; }}
    }}
    @media print {{
      body {{ background: var(--surface); }}
      main {{ width: 100%; padding: 0; }}
      .filters,
      .filter-status {{ display: none; }}
      tr[hidden] {{ display: table-row !important; }}
      .target {{ break-inside: avoid; }}
    }}
  </style>
</head>
<body>
  <main>
    <header class="report-header">
      <h1>Trivy Security Report</h1>
      <div class="report-meta">
        <span>{total_findings} vulnerability and secret findings</span>
        <span>Generated: {generated_at}</span>
      </div>
    </header>
    {alerts}
    <section aria-label="Severity filters">
      <div class="filters">{cards_html}</div>
      <p class="filter-status" aria-live="polite">Showing all findings. Select a severity to filter.</p>
    </section>
    <div class="targets">{targets_html}</div>
    <footer>Keep critical and high findings at zero before release.</footer>
  </main>
  <script>
    (() => {{
      const buttons = Array.from(document.querySelectorAll('[data-filter-severity]'));
      const rows = Array.from(document.querySelectorAll('tr[data-severity]'));
      const status = document.querySelector('.filter-status');
      let activeSeverity = null;

      const applyFilter = () => {{
        for (const button of buttons) {{
          button.setAttribute('aria-pressed', String(button.dataset.filterSeverity === activeSeverity));
        }}
        for (const row of rows) {{
          row.hidden = activeSeverity !== null && row.dataset.severity !== activeSeverity;
        }}
        status.textContent = activeSeverity === null
          ? `Showing all ${{rows.length}} findings. Select a severity to filter.`
          : `Showing ${{rows.filter((row) => !row.hidden).length}} ${{activeSeverity.toLowerCase()}} findings. Select again to clear.`;
      }};

      for (const button of buttons) {{
        button.addEventListener('click', () => {{
          const selectedSeverity = button.dataset.filterSeverity;
          activeSeverity = activeSeverity === selectedSeverity ? null : selectedSeverity;
          applyFilter();
        }});
      }}
      applyFilter();
    }})();
  </script>
</body>
</html>
"""


def render_trivy(input_file: Path) -> str:
    report = load_json(input_file)
    errors = [report["_report_error"]] if report.get("_report_error") else []
    results_value = report.get("Results")
    if not report.get("_report_error") and not isinstance(results_value, list):
        errors.append("The Trivy response did not contain a valid results list.")
    results = dictionary_list(results_value)
    if isinstance(results_value, list) and len(results) != len(results_value):
        errors.append("One or more invalid Trivy scan targets were omitted from the report.")

    counts: Counter[str] = Counter()
    target_sections = []
    for result in results:
        target = str(result.get("Target") or "Unknown target")
        vulnerabilities_value = result.get("Vulnerabilities")
        secrets_value = result.get("Secrets")
        vulnerabilities = dictionary_list(vulnerabilities_value)
        secrets = dictionary_list(secrets_value)
        if vulnerabilities_value is not None and not isinstance(vulnerabilities_value, list):
            errors.append(f"Trivy target {target} did not contain a valid vulnerabilities list.")
        if secrets_value is not None and not isinstance(secrets_value, list):
            errors.append(f"Trivy target {target} did not contain a valid secrets list.")
        if isinstance(vulnerabilities_value, list) and len(vulnerabilities) != len(vulnerabilities_value):
            errors.append(f"Trivy target {target} contained invalid vulnerability findings that were omitted.")
        if isinstance(secrets_value, list) and len(secrets) != len(secrets_value):
            errors.append(f"Trivy target {target} contained invalid secret findings that were omitted.")
        counts.update(normalized_trivy_severity(finding.get("Severity")) for finding in vulnerabilities)
        counts.update(normalized_trivy_severity(finding.get("Severity")) for finding in secrets)

        vulnerability_rows = []
        for finding in sorted(
            vulnerabilities,
            key=lambda item: SEVERITY_ORDER.get(normalized_trivy_severity(item.get("Severity")), 99),
        ):
            severity = normalized_trivy_severity(finding.get("Severity"))
            identifier = text(finding.get("VulnerabilityID"))
            primary_url = safe_https_url(finding.get("PrimaryURL"))
            linked_identifier = (
                f'<a class="finding-link monospace" href="{primary_url}" target="_blank" '
                f'rel="noopener noreferrer">{identifier}</a>'
                if primary_url
                else f'<span class="monospace">{identifier}</span>'
            )
            vulnerability_rows.append(
                f'<tr data-severity="{severity}">'
                f"<td>{severity_badge(severity)}</td>"
                f"<td>{linked_identifier}</td>"
                f'<td class="monospace">{text(finding.get("PkgName"))}</td>'
                f'<td class="monospace">{text(finding.get("InstalledVersion"))}</td>'
                f'<td class="monospace">{text(finding.get("FixedVersion"))}</td>'
                f"<td>{text(finding.get('Title'))}</td></tr>"
            )

        secret_rows = []
        for finding in sorted(
            secrets,
            key=lambda item: SEVERITY_ORDER.get(normalized_trivy_severity(item.get("Severity")), 99),
        ):
            severity = normalized_trivy_severity(finding.get("Severity"))
            secret_rows.append(
                f'<tr data-severity="{severity}">'
                f"<td>{severity_badge(severity)}</td>"
                f'<td class="monospace">{text(finding.get("RuleID"))}</td>'
                f"<td>{text(finding.get('Category'))}</td>"
                f"<td>{text(finding.get('Title'))}</td>"
                f'<td class="monospace">{text(finding.get("StartLine"))}</td></tr>'
            )

        target_metadata = " · ".join(
            str(value)
            for value in (result.get("Class"), result.get("Type"))
            if value not in (None, "")
        )
        finding_sections = []
        if vulnerabilities_value is not None or vulnerability_rows:
            finding_sections.append(
                '<section class="finding-section"><div class="section-header">'
                f"<h2>Vulnerabilities ({len(vulnerability_rows)})</h2>"
                "<p>Upgrade installed packages to a listed fixed version when available.</p></div>"
                + trivy_table(
                    f"Vulnerabilities for {target}",
                    ["Severity", "ID", "Package", "Installed", "Fixed", "Title"],
                    vulnerability_rows,
                    "No vulnerabilities were returned for this target.",
                )
                + "</section>"
            )
        if secrets_value is not None or secret_rows:
            finding_sections.append(
                '<section class="finding-section"><div class="section-header">'
                f"<h2>Secrets ({len(secret_rows)})</h2>"
                "<p>Remove exposed material and rotate affected credentials.</p></div>"
                + trivy_table(
                    f"Secret findings for {target}",
                    ["Severity", "Rule", "Category", "Title", "Line"],
                    secret_rows,
                    "No secret findings were returned for this target.",
                )
                + "</section>"
            )
        if not finding_sections:
            finding_sections.append('<div class="empty-state">No findings were returned for this target.</div>')

        target_kind = f'<span class="target-kind">{text(target_metadata)}</span>' if target_metadata else ""
        target_sections.append(
            '<article class="target">'
            f'<header class="target-header"><code>{text(target)}</code>{target_kind}</header>'
            + "".join(finding_sections)
            + "</article>"
        )

    return trivy_page(counts, target_sections, errors)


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
