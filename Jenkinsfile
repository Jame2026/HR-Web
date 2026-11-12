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
        string(name: 'HARBOR_REGISTRY', defaultValue: '', description: 'Harbor host only, without https://')
        string(name: 'HARBOR_PROJECT', defaultValue: 'hrm-system', description: 'Harbor project name')
        booleanParam(name: 'DEPLOY_STAGING', defaultValue: true, description: 'Deploy the immutable image after CI passes')
    }

    environment {
        REPO_URL          = 'https://github.com/OPSSolution/hrmsystem.git'
        GIT_BRANCH        = 'docker-compose'
        GIT_CREDENTIAL_ID = 'github-credential'

        SONAR_HOST_URL       = 'https://sonar.opssolution.tech'
        SONAR_PROJECT_KEY    = 'hrmsystem-staging'
        SONAR_CREDENTIAL_ID  = 'sonarqube-token'
        HARBOR_PUSH_CREDENTIAL_ID = 'harbor-robot-push'
        HARBOR_PULL_CREDENTIAL_ID = 'harbor-robot-pull'
        SSH_CREDENTIAL_ID    = 'staging-server'
        HOST_CREDENTIAL_ID   = 'staging-host'
        HOST_KEYS_CREDENTIAL_ID = 'staging-known-hosts'

        TRIVY_IMAGE = 'aquasec/trivy:0.76.1@sha256:790fd66d1697395d8693d1acaa1ea702406a20f109b6fc7bac8db623eca6c06c'
    }

    stages {
        stage('Preflight') {
            steps {
                script {
                    if (!(params.HARBOR_REGISTRY ==~ /^[a-zA-Z0-9.-]+(?::[0-9]+)?$/)) {
                        error('HARBOR_REGISTRY must be a registry host, optionally with a port, and must not include a URL scheme.')
                    }
                    if (!(params.HARBOR_PROJECT ==~ /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/)) {
                        error('HARBOR_PROJECT contains unsupported characters.')
                    }
                }
                sh '''#!/bin/sh
set -eu
docker info >/dev/null
git --version
node --version
if [ "$DEPLOY_STAGING" = "true" ]; then
  ansible-playbook --version | head -n 1
fi
'''
            }
        }

        stage('Clone') {
            steps {
                dir('source') {
                    git url: env.REPO_URL, branch: env.GIT_BRANCH, credentialsId: env.GIT_CREDENTIAL_ID
                    script {
                        env.SOURCE_SHA = sh(script: 'git rev-parse HEAD', returnStdout: true).trim()
                        env.IMAGE_TAG = env.SOURCE_SHA.takeRight(5)
                        env.APP_IMAGE = "${params.HARBOR_REGISTRY}/${params.HARBOR_PROJECT}/hrmsystem:${env.IMAGE_TAG}"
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
npm ci --ignore-scripts
npm rebuild esbuild
npm run prisma:generate --workspace=backend
npm run lint
npm run type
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
                                sh '''#!/bin/sh
set -eu
"$SCANNER_HOME/bin/sonar-scanner" \
  -Dsonar.projectKey="$SONAR_PROJECT_KEY" \
  -Dsonar.qualitygate.wait=true \
  -Dsonar.qualitygate.timeout=600
'''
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
'''
                }
            }
        }

        stage('Scan image') {
            steps {
                sh '''#!/bin/sh
set -eu
docker run --rm --cap-drop ALL --security-opt no-new-privileges:true \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v trivy-cache:/root/.cache/trivy \
  "$TRIVY_IMAGE" image --image-src docker \
  --scanners vuln,secret --severity HIGH,CRITICAL \
  --exit-code 1 --timeout 10m --no-progress "$APP_IMAGE"
'''
            }
        }

        stage('Push') {
            steps {
                withCredentials([usernamePassword(credentialsId: env.HARBOR_PUSH_CREDENTIAL_ID, usernameVariable: 'HARBOR_USER', passwordVariable: 'HARBOR_PASS')]) {
                    sh '''#!/bin/sh
set -eu
DOCKER_CONFIG=$(mktemp -d)
export DOCKER_CONFIG
trap 'rm -rf "$DOCKER_CONFIG"' EXIT
printf '%s' "$HARBOR_PASS" | docker login "$HARBOR_REGISTRY" --username "$HARBOR_USER" --password-stdin
docker push "$APP_IMAGE"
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
                            usernamePassword(credentialsId: env.HARBOR_PULL_CREDENTIAL_ID, usernameVariable: 'HARBOR_USER', passwordVariable: 'HARBOR_PASS')
                    ]) {
                        sh '''#!/bin/sh
set -eu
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
            sh '''#!/bin/sh
docker image rm -f "${APP_IMAGE:-none}" >/dev/null 2>&1 || true
'''
            deleteDir()
        }
    }
}
