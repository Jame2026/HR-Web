pipeline {
    agent any


    options {
        disableConcurrentBuilds()
        skipDefaultCheckout(true)
        timestamps()
        timeout(time: 180, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '30'))
    }


    parameters {
        choice(name: 'SONAR_PROJECT_KEY', choices: ['hrmsystem-staging'], description: 'SonarQube project key')
        choice(name: 'HARBOR_PROJECT', choices: ['hrm-system'], description: 'Harbor project name')
        booleanParam(name: 'DEPLOY_STAGING', defaultValue: false, description: 'Deploy to staging only after the host and pinned host-key credentials are configured')
    }


    environment {
        REPO_URL          = 'https://github.com/OPSSolution/hrmsystem.git'
        GIT_BRANCH        = 'new-ui'
        GIT_CREDENTIAL_ID = 'github-credential'

        HARBOR_REGISTRY      = 'harbor.opssolution.tech'
        SONAR_HOST_URL       = 'https://sonar.opssolution.tech'
        SONAR_CREDENTIAL_ID  = 'sonarqube-token'
        HARBOR_CREDENTIAL_ID = 'harbor-robot'
        SSH_CREDENTIAL_ID    = 'staging-server'
        HOST_CREDENTIAL_ID   = 'staging-host'
        HOST_KEYS_CREDENTIAL_ID = 'staging-known-hosts'
        SONAR_TELEGRAM_BOT_CREDENTIAL_ID = 'telegram-sonar-bot-token'
        TRIVY_TELEGRAM_BOT_CREDENTIAL_ID = 'telegram-trivy-bot-token'
        POST_TELEGRAM_BOT_CREDENTIAL_ID = 'telegram-post-bot-token'
        TELEGRAM_CHAT_CREDENTIAL_ID = 'telegram-chat-id'
        TRIVY_IMAGE = 'aquasec/trivy:0.76.1@sha256:790fd66d1697395d8693d1acaa1ea702406a20f109b6fc7bac8db623eca6c06c'
    }


    stages {
        stage('Preflight') {
            steps {
                script {
                    if (!(params.HARBOR_PROJECT ==~ /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/)) {
                        error('HARBOR_PROJECT contains unsupported characters.')
                    }
                }
                sh '''#!/bin/sh
                set -eu
                docker info >/dev/null
                git --version
                python3 --version
                '''
            }
        }

        stage('Cleanup') {
            steps {
                deleteDir()
            }
        }


        stage('Clone') {
            steps {
                dir('source') {
                    git url: env.REPO_URL, branch: env.GIT_BRANCH, credentialsId: env.GIT_CREDENTIAL_ID
                    script {
                        env.SOURCE_SHA = sh(script: 'git rev-parse HEAD', returnStdout: true).trim()
                        env.IMAGE_TAG = env.SOURCE_SHA.substring(env.SOURCE_SHA.length() - 5)
                        env.APP_IMAGE = "${env.HARBOR_REGISTRY}/${params.HARBOR_PROJECT}/hrmsystem:${env.IMAGE_TAG}"
                        env.MIGRATE_IMAGE = "${env.HARBOR_REGISTRY}/${params.HARBOR_PROJECT}/hrmsystem-migrate:${env.IMAGE_TAG}"
                        currentBuild.description = "${env.GIT_BRANCH} @ ${env.IMAGE_TAG}"
                    }
                }
            }
        }


        stage('Test') {
            steps {
                dir('source') {
                    sh '''#!/bin/sh
set -eu
test -f Dockerfile
test -f docker-compose.yaml
test -f ansible/deploy_staging.yml
python3 scripts/ci/test_jenkinsfile_policy.py
docker build --pull --target checks --tag "hrmsystem-checks:$IMAGE_TAG" .
'''
                }
            }
        }

        stage('Scan code') {
            steps {
                dir('source') {
                    script {
                        def scannerHome = tool 'sonar-scanner'
                        withEnv(["SCANNER_HOME=${scannerHome}"]) {
                            withCredentials([string(credentialsId: env.SONAR_CREDENTIAL_ID, variable: 'SONAR_TOKEN')]) {
                                def sonarStatus = sh(script: '''#!/bin/sh
set -u
mkdir -p reports/sonar

"$SCANNER_HOME/bin/sonar-scanner" \
  -Dsonar.projectKey="$SONAR_PROJECT_KEY" \
  -Dsonar.host.url="$SONAR_HOST_URL" \
  -Dsonar.qualitygate.wait=true \
  -Dsonar.qualitygate.timeout=600 \
  > reports/sonar/scanner.log 2>&1
scanner_status=$?
cat reports/sonar/scanner.log

report_status=0
if [ -f .scannerwork/report-task.txt ]; then
  cp .scannerwork/report-task.txt reports/sonar/report-task.txt
  dashboard_url=$(sed -n 's/^dashboardUrl=//p' .scannerwork/report-task.txt)
  {
    printf 'project=%s\n' "$SONAR_PROJECT_KEY"
    printf 'commit=%s\n' "$SOURCE_SHA"
    printf 'dashboard=%s\n' "$dashboard_url"
  } > reports/sonar/summary.txt

  auth_config=$(mktemp)
  chmod 600 "$auth_config"
  trap 'rm -f "$auth_config"' EXIT
  printf 'user = "%s:"\n' "$SONAR_TOKEN" > "$auth_config"

  curl --config "$auth_config" --fail --silent --show-error \
    "$SONAR_HOST_URL/api/qualitygates/project_status?projectKey=$SONAR_PROJECT_KEY" \
    --output reports/sonar/quality-gate.json || report_status=1
  curl --config "$auth_config" --fail --silent --show-error \
    "$SONAR_HOST_URL/api/issues/search?componentKeys=$SONAR_PROJECT_KEY&resolved=false&ps=500" \
    --output reports/sonar/issues.json || report_status=1
  curl --config "$auth_config" --fail --silent --show-error \
    "$SONAR_HOST_URL/api/hotspots/search?projectKey=$SONAR_PROJECT_KEY&status=TO_REVIEW&ps=500" \
    --output reports/sonar/security-hotspots.json || report_status=1
else
  printf 'Sonar did not create .scannerwork/report-task.txt.\n' > reports/sonar/report-error.txt
  report_status=1
fi

python3 scripts/ci/render-security-reports.py sonar \
  --input-dir reports/sonar \
  --output reports/sonar/report.html || report_status=1

final_status=$report_status
if [ "$scanner_status" -ne 0 ]; then
  final_status=$scanner_status
fi
printf '%s\n' "$final_status" > reports/sonar/exit-code.txt
exit "$final_status"
''', returnStatus: true)
                                archiveArtifacts artifacts: 'reports/sonar/**', allowEmptyArchive: true
                                withCredentials([
                                        string(credentialsId: env.SONAR_TELEGRAM_BOT_CREDENTIAL_ID, variable: 'TELEGRAM_BOT_TOKEN'),
                                        string(credentialsId: env.TELEGRAM_CHAT_CREDENTIAL_ID, variable: 'TELEGRAM_CHAT_ID')
                                ]) {
                                    def telegramStatus = sh(script: '''#!/bin/sh
set -eu
if [ -s reports/sonar/report.html ]; then
  set -- reports/sonar/report.html
else
  set -- reports/sonar/summary.txt reports/sonar/quality-gate.json reports/sonar/issues.json reports/sonar/security-hotspots.json
fi
sh scripts/ci/send-telegram-reports.sh \
  "Sonar report #$BUILD_NUMBER ($IMAGE_TAG)" \
  "$@"
''', returnStatus: true)
                                    if (telegramStatus != 0) {
                                        echo 'Warning: Sonar reports were archived, but Telegram delivery failed.'
                                    }
                                }
                                if (sonarStatus != 0) {
                                    echo "Sonar scan or report generation failed with exit code ${sonarStatus}. Review the failure at the deployment approval gate."
                                }
                            }
                        }
                    }
                }
            }
        }

        stage('Build') {
            steps {
                dir('source') {
                    sh '''#!/bin/sh
set -eu
docker build --pull --target runtime --tag "$APP_IMAGE" \
  --label "org.opencontainers.image.revision=$SOURCE_SHA" \
  --label "org.opencontainers.image.source=$REPO_URL" .
docker build --pull --target migrate --tag "$MIGRATE_IMAGE" \
  --label "org.opencontainers.image.revision=$SOURCE_SHA" \
  --label "org.opencontainers.image.source=$REPO_URL" .
'''
                }
            }
        }

        stage('Scan image') {
            steps {
                dir('source') {
                    script {
                        def trivyStatus = sh(script: '''#!/bin/sh
set -u
mkdir -p reports/trivy
scan_dir=$(mktemp -d)
trap 'rm -rf "$scan_dir"' EXIT
docker save "$APP_IMAGE" -o "$scan_dir/image.tar" || exit $?

docker run --rm --cap-drop ALL --security-opt no-new-privileges:true \
  -v "$scan_dir:/scan:ro" \
  -v trivy-cache:/root/.cache/trivy \
  "$TRIVY_IMAGE" image --input /scan/image.tar \
  --scanners vuln,secret --severity HIGH,CRITICAL \
  --exit-code 0 --timeout 10m --no-progress --skip-version-check \
  --format json > reports/trivy/report.json
full_report_status=$?

python3 scripts/ci/render-security-reports.py trivy \
  --input reports/trivy/report.json \
  --output reports/trivy/report.html
html_status=$?

docker run --rm --cap-drop ALL --security-opt no-new-privileges:true \
  -v "$scan_dir:/scan:ro" \
  -v trivy-cache:/root/.cache/trivy \
  "$TRIVY_IMAGE" image --input /scan/image.tar \
  --scanners vuln,secret --severity HIGH,CRITICAL --ignore-unfixed \
  --exit-code 1 --timeout 10m --no-progress --skip-version-check \
  --format json > reports/trivy/deployment-gate.json
gate_status=$?

docker run --rm --cap-drop ALL --security-opt no-new-privileges:true \
  -v "$scan_dir:/scan:ro" \
  -v trivy-cache:/root/.cache/trivy \
  "$TRIVY_IMAGE" image --input /scan/image.tar \
  --scanners vuln,secret --severity HIGH,CRITICAL \
  --exit-code 0 --timeout 10m --no-progress --skip-version-check \
  --format table > reports/trivy/report.txt
report_status=$?

cat reports/trivy/report.txt
final_status=$report_status
if [ "$html_status" -ne 0 ]; then
  final_status=$html_status
fi
if [ "$full_report_status" -ne 0 ]; then
  final_status=$full_report_status
fi
if [ "$gate_status" -ne 0 ]; then
  final_status=$gate_status
fi
printf '%s\n' "$final_status" > reports/trivy/exit-code.txt
exit "$final_status"
''', returnStatus: true)
                        archiveArtifacts artifacts: 'reports/trivy/**', allowEmptyArchive: true
                        withCredentials([
                                string(credentialsId: env.TRIVY_TELEGRAM_BOT_CREDENTIAL_ID, variable: 'TELEGRAM_BOT_TOKEN'),
                                string(credentialsId: env.TELEGRAM_CHAT_CREDENTIAL_ID, variable: 'TELEGRAM_CHAT_ID')
                        ]) {
                            def telegramStatus = sh(script: '''#!/bin/sh
set -eu
if [ -s reports/trivy/report.html ]; then
  set -- reports/trivy/report.html
else
  set -- reports/trivy/report.txt reports/trivy/report.json
fi
sh scripts/ci/send-telegram-reports.sh \
  "Trivy report #$BUILD_NUMBER ($IMAGE_TAG)" \
  "$@"
''', returnStatus: true)
                            if (telegramStatus != 0) {
                                echo 'Warning: Trivy reports were archived, but Telegram delivery failed.'
                            }
                        }
                        if (trivyStatus != 0) {
                            echo "Trivy scan or report generation failed with exit code ${trivyStatus}. Review the failure at the deployment approval gate."
                        }
                    }
                }
            }
        }

        stage('Deployment security gate') {
            steps {
                script {
                    def sonarStatus = fileExists('source/reports/sonar/exit-code.txt')
                            ? readFile('source/reports/sonar/exit-code.txt').trim()
                            : 'not-run'
                    def trivyStatus = fileExists('source/reports/trivy/exit-code.txt')
                            ? readFile('source/reports/trivy/exit-code.txt').trim()
                            : 'not-run'
                    def approvalMessage = """HR System CI/CD approval required
Build: ${env.JOB_NAME} #${env.BUILD_NUMBER}
Image: ${env.APP_IMAGE}
Sonar status: ${sonarStatus}
Trivy status: ${trivyStatus}
Review the archived reports and Telegram attachments, then approve or abort in Jenkins:
${env.BUILD_URL}input/"""
                    withCredentials([
                            string(credentialsId: env.POST_TELEGRAM_BOT_CREDENTIAL_ID, variable: 'TELEGRAM_BOT_TOKEN'),
                            string(credentialsId: env.TELEGRAM_CHAT_CREDENTIAL_ID, variable: 'TELEGRAM_CHAT_ID')
                    ]) {
                        withEnv(["TELEGRAM_MESSAGE=${approvalMessage}"]) {
                            def telegramStatus = sh(script: 'sh source/scripts/ci/send-telegram-message.sh', returnStatus: true)
                            if (telegramStatus != 0) {
                                echo 'Warning: deployment approval request could not be sent to Telegram; approve or abort directly in Jenkins.'
                            }
                        }
                    }
                    input message: "Approve image publish and deployment? Sonar: ${sonarStatus}, Trivy: ${trivyStatus}. Review the reports before approving.", ok: 'Approve and push'
                }
            }
        }

        stage('Push') {
            steps {
                withCredentials([usernamePassword(credentialsId: env.HARBOR_CREDENTIAL_ID, usernameVariable: 'HARBOR_USER', passwordVariable: 'HARBOR_PASS')]) {
                    sh '''#!/bin/sh
set -eu
DOCKER_CONFIG=$(mktemp -d)
export DOCKER_CONFIG
trap 'rm -rf "$DOCKER_CONFIG"' EXIT
printf '%s' "$HARBOR_PASS" | docker login "$HARBOR_REGISTRY" --username "$HARBOR_USER" --password-stdin
docker push "$APP_IMAGE"
docker push "$MIGRATE_IMAGE"
'''
                }
            }
        }

        stage('Deploy staging') {
            when { expression { params.DEPLOY_STAGING } }
            steps {
                dir('source') {
                    withCredentials([
                            sshUserPrivateKey(credentialsId: env.SSH_CREDENTIAL_ID, keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER'),
                            string(credentialsId: env.HOST_CREDENTIAL_ID, variable: 'STAGING_HOST'),
                            file(credentialsId: env.HOST_KEYS_CREDENTIAL_ID, variable: 'KNOWN_HOSTS_FILE'),
                            usernamePassword(credentialsId: env.HARBOR_CREDENTIAL_ID, usernameVariable: 'HARBOR_USER', passwordVariable: 'HARBOR_PASS')
                    ]) {
                        sh '''#!/bin/sh
set -eu
command -v ansible-playbook >/dev/null 2>&1 || {
  echo 'Blocked: ansible-playbook is required for staging deployment.' >&2
  exit 1
}
export ANSIBLE_HOST_KEY_CHECKING=true
export ANSIBLE_SSH_ARGS="-o UserKnownHostsFile=$KNOWN_HOSTS_FILE -o StrictHostKeyChecking=yes -o ControlMaster=auto -o ControlPersist=60s"
ansible-playbook ansible/deploy_staging.yml \
  --inventory "$STAGING_HOST," \
  --private-key "$SSH_KEY" \
  --user "$SSH_USER"
'''
                    }
                }
            }
        }
    }

    post {
        always {
            script {
                try {
                    withCredentials([
                            string(credentialsId: env.POST_TELEGRAM_BOT_CREDENTIAL_ID, variable: 'TELEGRAM_BOT_TOKEN'),
                            string(credentialsId: env.TELEGRAM_CHAT_CREDENTIAL_ID, variable: 'TELEGRAM_CHAT_ID')
                    ]) {
                        withEnv(["PIPELINE_RESULT=${currentBuild.currentResult}"]) {
                            def telegramStatus = sh(script: '''#!/bin/sh
set -eu

case "$TELEGRAM_BOT_TOKEN" in
  *[!A-Za-z0-9:_-]*) exit 1 ;;
esac
case "$TELEGRAM_CHAT_ID" in
  -*) numeric_chat_id=${TELEGRAM_CHAT_ID#-} ;;
  *) numeric_chat_id=$TELEGRAM_CHAT_ID ;;
esac
case "$numeric_chat_id" in
  '' | *[!0-9]*) exit 1 ;;
esac

notification_dir=$(mktemp -d)
trap 'rm -rf "$notification_dir"' EXIT
message_file="$notification_dir/message.txt"
request_config="$notification_dir/request.conf"

{
  printf 'HR System CI/CD\n'
  printf 'Status: %s\n' "$PIPELINE_RESULT"
  printf 'Build: %s #%s\n' "$JOB_NAME" "$BUILD_NUMBER"
  printf 'Image: %s\n' "${APP_IMAGE:-not-built}"
  printf 'URL: %s\n' "$BUILD_URL"
} > "$message_file"

{
  printf 'url = "https://api.telegram.org/bot%s/sendMessage"\n' "$TELEGRAM_BOT_TOKEN"
  printf 'silent\n'
  printf 'show-error\n'
  printf 'fail\n'
  printf 'data-urlencode = "chat_id=%s"\n' "$TELEGRAM_CHAT_ID"
  printf 'data-urlencode = "text@%s"\n' "$message_file"
  printf 'output = "/dev/null"\n'
} > "$request_config"
chmod 600 "$request_config"

curl --config "$request_config"
''', returnStatus: true)
                            if (telegramStatus != 0) {
                                echo 'Warning: post-action Telegram notification failed.'
                            }
                        }
                    }
                } catch (Exception notificationError) {
                    echo "Warning: post-action Telegram notification could not start: ${notificationError.message}"
                }
            }
        }
        cleanup {
            sh '''#!/bin/sh
docker image rm -f "${APP_IMAGE:-none}" "${MIGRATE_IMAGE:-none}" "hrmsystem-checks:${IMAGE_TAG:-none}" >/dev/null 2>&1 || true
'''
            deleteDir()
        }
    }
}
