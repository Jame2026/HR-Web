"""Guard deployment order and opt-in while staging credentials are incomplete."""
from pathlib import Path
import json
import unittest

ROOT = Path(__file__).resolve().parents[2]
PIPELINE = (ROOT / 'Jenkinsfile').read_text()
DOCKERFILE = (ROOT / 'Dockerfile').read_text()
LOCK = json.loads((ROOT / 'package-lock.json').read_text())
PACKAGE = json.loads((ROOT / 'package.json').read_text())


class JenkinsPipelinePolicyTests(unittest.TestCase):
    def test_preflight_shell_is_a_single_pipeline_step(self):
        preflight = PIPELINE.split("stage('Preflight')", 1)[1].split("stage('Cleanup')", 1)[0]
        self.assertRegex(preflight, r"(?m)^[ \t]*sh[ \t]+'''#!/bin/sh",
                         'a newline after bare sh makes the script a separate, invalid declarative step')

    def test_pipeline_stage_order(self):
        stages = [
            'Preflight', 'Cleanup', 'Clone', 'Test', 'Scan code', 'Build',
            'Scan image', 'Deployment security gate', 'Push', 'Deploy staging',
        ]
        positions = [PIPELINE.index(f"stage('{stage}')") for stage in stages]
        self.assertEqual(positions, sorted(positions))
        cleanup = PIPELINE.split("stage('Cleanup')", 1)[1].split("stage('Clone')", 1)[0]
        self.assertIn('deleteDir()', cleanup)

    def test_deployment_gate_requires_review_before_publish(self):
        self.assertLess(PIPELINE.index("stage('Deployment security gate')"), PIPELINE.index("stage('Push')"))
        gate = PIPELINE.split("stage('Deployment security gate')", 1)[1].split("stage('Push')", 1)[0]
        self.assertIn('send-telegram-message.sh', gate)
        self.assertIn('input message:', gate)
        self.assertIn("ok: 'Approve and push'", gate)

    def test_image_scanner_cannot_control_docker_daemon(self):
        self.assertNotIn('/var/run/docker.sock', PIPELINE)
        self.assertIn('docker save "$APP_IMAGE"', PIPELINE)
        self.assertIn('--input /scan/image.tar', PIPELINE)

    def test_linux_rollup_native_binary_is_in_lockfile(self):
        rollup = LOCK['packages']['node_modules/rollup']
        for architecture in ['x64', 'arm64']:
            name = f'@rollup/rollup-linux-{architecture}-gnu'
            with self.subTest(package=name):
                native = LOCK['packages'].get(f'node_modules/{name}')
                self.assertIsNotNone(native)
                self.assertEqual(native['version'], rollup['version'])
                self.assertEqual(rollup['optionalDependencies'][name], rollup['version'])
                self.assertTrue(native.get('integrity'))

    def test_rollup_and_linux_packages_share_an_exact_version_pin(self):
        version = LOCK['packages']['node_modules/rollup']['version']
        self.assertEqual(PACKAGE['overrides'].get('rollup'), version)
        for architecture in ['x64', 'arm64']:
            name = f'@rollup/rollup-linux-{architecture}-gnu'
            with self.subTest(package=name):
                self.assertEqual(PACKAGE['optionalDependencies'][name], version)
                self.assertEqual(LOCK['packages']['']['optionalDependencies'][name], version)

    def test_check_image_runs_module_smoke_tests(self):
        self.assertTrue('COPY scripts/test-modules.mjs scripts/test-modules.mjs' in DOCKERFILE)
        self.assertTrue('npm run test:modules' in DOCKERFILE)

    def test_ci_executes_pipeline_policy_regressions(self):
        test_stage = PIPELINE.split("stage('Test')", 1)[1].split("stage('Scan code')", 1)[0]
        self.assertIn('python3 scripts/ci/test_jenkinsfile_policy.py', test_stage)
        self.assertIn('python3 scripts/ci/test_render_security_reports.py', test_stage)

    def test_deploy_tooling_is_not_required_for_ci_only(self):
        preflight = PIPELINE.split("stage('Preflight')", 1)[1].split("stage('Clone')", 1)[0]
        deploy = PIPELINE.split("stage('Deploy staging')", 1)[1].split('post {', 1)[0]
        self.assertNotIn('ansible-playbook', preflight)
        self.assertIn('command -v ansible-playbook', deploy)

    def test_e2e_roles_are_restored_when_setup_fails(self):
        e2e = (ROOT / 'backend/scripts/e2e/scenarios-01.ts').read_text()
        for title in ['branch-scoped users cannot change', 'self-submitted complaint cannot be assigned']:
            block = e2e.split(title, 1)[1].split('    await step(', 1)[0]
            self.assertLess(block.index('try {'), block.index('user_role_assignments.update'),
                            'role mutation must be inside try/finally')
            self.assertIn('finally {', block)

    def test_staging_deployment_requires_explicit_opt_in(self):
        self.assertTrue("booleanParam(name: 'DEPLOY_STAGING', defaultValue: false" in PIPELINE,
                        'staging deployment must default off')
        deploy = PIPELINE.split("stage('Deploy staging')", 1)[1]
        self.assertTrue('when { expression { params.DEPLOY_STAGING } }' in deploy.split('post {', 1)[0],
                        'deployment stage must require opt-in')


if __name__ == '__main__':
    unittest.main()
