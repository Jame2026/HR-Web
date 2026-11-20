import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[2]
RENDERER = ROOT / "scripts" / "ci" / "render-security-reports.py"


class ReportRendererTestCase(unittest.TestCase):
    def render_report(self, arguments, files):
        with tempfile.TemporaryDirectory() as directory:
            input_dir = Path(directory)
            for name, contents in files.items():
                path = input_dir / name
                if isinstance(contents, dict):
                    path.write_text(json.dumps(contents), encoding="utf-8")
                else:
                    path.write_text(contents, encoding="utf-8")
            output = input_dir / "report.html"
            subprocess.run(
                [
                    sys.executable,
                    str(RENDERER),
                    *arguments(input_dir),
                    "--output",
                    str(output),
                ],
                check=True,
            )
            return output.read_text(encoding="utf-8")


class SonarReportTests(ReportRendererTestCase):
    def render(self, files):
        return self.render_report(
            lambda input_dir: ["sonar", "--input-dir", str(input_dir)],
            files,
        )

    def test_renders_scan_data_without_template_examples(self):
        report = self.render({
            "quality-gate.json": {
                "projectStatus": {
                    "status": "ERROR",
                    "conditions": [{
                        "status": "ERROR",
                        "metricKey": "new_coverage",
                        "comparator": "LT",
                        "errorThreshold": "80",
                        "actualValue": "72.5",
                    }],
                },
            },
            "issues.json": {
                "total": 1,
                "issues": [{
                    "severity": "CRITICAL",
                    "type": "BUG",
                    "message": "Unsafe <input>",
                    "component": "hrmsystem-staging:backend/app.ts",
                    "line": 42,
                    "rule": "typescript:S123",
                    "effort": "15min",
                }],
            },
            "security-hotspots.json": {
                "paging": {"total": 1},
                "hotspots": [{
                    "vulnerabilityProbability": "HIGH",
                    "securityCategory": "auth",
                    "message": "Review authentication flow",
                    "component": "hrmsystem-staging:backend/auth.ts",
                    "line": 9,
                    "status": "TO_REVIEW",
                }],
            },
            "summary.txt": (
                "project=hrmsystem-staging\n"
                "commit=abcdef1234567890\n"
                "dashboard=https://sonar.example.test/dashboard?id=hrmsystem-staging\n"
            ),
        })

        self.assertIn("Code Quality Report — hrmsystem-staging", report)
        self.assertIn('class="gate gate-failed"', report)
        self.assertIn("Unsafe &lt;input&gt;", report)
        self.assertIn("backend/app.ts", report)
        self.assertIn("Review authentication flow", report)
        self.assertIn("Open in SonarQube", report)
        self.assertNotIn("{{", report)
        self.assertNotIn("UserService.java", report)

    def test_reports_pagination_and_rejects_unsafe_dashboard_url(self):
        report = self.render({
            "quality-gate.json": {"projectStatus": {"status": "OK", "conditions": []}},
            "issues.json": {"total": 501, "issues": []},
            "security-hotspots.json": {"paging": {"total": 0}, "hotspots": []},
            "summary.txt": "project=hrmsystem-staging\ndashboard=javascript:alert(1)\n",
        })

        self.assertIn("Showing 0 of 501 unresolved issues returned by SonarQube.", report)
        self.assertIn('class="gate gate-passed"', report)
        self.assertNotIn("javascript:", report)
        self.assertNotIn("Open in SonarQube", report)

    def test_missing_inputs_produce_an_explicit_error_report(self):
        report = self.render({})

        self.assertIn("Quality gate status was unavailable", report)
        self.assertIn('role="alert"', report)
        self.assertIn("No report data was available", report)
        self.assertIn("SonarQube project", report)


class TrivyReportTests(ReportRendererTestCase):
    def render(self, report):
        return self.render_report(
            lambda input_dir: ["trivy", "--input", str(input_dir / "report.json")],
            {"report.json": report},
        )

    def test_renders_target_findings_without_sample_data(self):
        report = self.render({
            "SchemaVersion": 2,
            "Results": [{
                "Target": "hrmsystem:staging (debian 12.5)",
                "Class": "os-pkgs",
                "Type": "debian",
                "Vulnerabilities": [{
                    "Severity": "CRITICAL",
                    "VulnerabilityID": "CVE-2026-1234",
                    "PkgName": "libexample",
                    "InstalledVersion": "1.0.0",
                    "FixedVersion": "1.0.1",
                    "PrimaryURL": "https://avd.aquasec.com/nvd/cve-2026-1234",
                    "Title": "Example <overflow> finding",
                }],
                "Secrets": [{
                    "Severity": "HIGH",
                    "RuleID": "private-key",
                    "Category": "AsymmetricPrivateKey",
                    "Title": "Asymmetric private key",
                    "StartLine": 17,
                }],
            }],
        })

        self.assertIn("Trivy Security Report", report)
        self.assertIn("hrmsystem:staging (debian 12.5)", report)
        self.assertIn("CVE-2026-1234", report)
        self.assertIn("Example &lt;overflow&gt; finding", report)
        self.assertIn('data-severity="CRITICAL"', report)
        self.assertIn('data-filter-severity="HIGH"', report)
        self.assertIn("Asymmetric private key", report)
        self.assertIn("https://avd.aquasec.com/nvd/cve-2026-1234", report)
        self.assertNotIn("CVE-2024-5535", report)
        self.assertNotIn("🛡️", report)

    def test_rejects_unsafe_finding_urls_and_normalizes_unknown_severity(self):
        report = self.render({
            "Results": [{
                "Target": "<application>",
                "Vulnerabilities": [{
                    "Severity": "UNTRUSTED",
                    "VulnerabilityID": "LOCAL-1",
                    "PrimaryURL": "javascript:alert(1)",
                    "Title": "Local finding",
                }],
            }],
        })

        self.assertIn('data-severity="UNKNOWN"', report)
        self.assertIn("&lt;application&gt;", report)
        self.assertNotIn("<application>", report)
        self.assertIn("LOCAL-1", report)
        self.assertNotIn("javascript:", report)
        self.assertNotIn('class="finding-link', report)

    def test_missing_results_produce_an_explicit_error_report(self):
        report = self.render({})

        self.assertIn('role="alert"', report)
        self.assertIn("did not contain a valid results list", report)
        self.assertIn("No scan targets were returned", report)


if __name__ == "__main__":
    unittest.main()
