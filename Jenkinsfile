pipeline {
    agent any

    environment {
        AWS_REGION       = 'ap-south-1'
        AWS_ACCOUNT      = '469465348676'
        ECR_REPO         = 'clinicflow-ai'
        EC2_INSTANCE     = 'i-067664014eb97abf9'

        ECR_REGISTRY     = "${AWS_ACCOUNT}.dkr.ecr.${AWS_REGION}.amazonaws.com"
        IMAGE_URI        = "${AWS_ACCOUNT}.dkr.ecr.${AWS_REGION}.amazonaws.com/clinicflow-ai"
        AWS_DEFAULT_REGION = 'ap-south-1'
    }

    options {
        disableConcurrentBuilds()
        timestamps()
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Verify Tools') {
            steps {
                sh '''
                    set -e
                    bun --version
                    docker --version
                    aws --version
                    jq --version
                '''
            }
        }

        stage('Install Dependencies') {
            steps {
                sh 'bun install --frozen-lockfile'
            }
        }

        stage('TypeScript Validation') {
            steps {
                sh 'bun run lint'
            }
        }

        stage('Run Tests') {
            steps {
                sh 'bun run test'
            }
        }

        stage('Build Application') {
            steps {
                sh 'bun run build'
            }
        }

        stage('Build Docker Image') {
            steps {
                sh '''
                    set -e
                    docker build \
                      -t ${ECR_REPO}:${BUILD_NUMBER} \
                      .
                '''
            }
        }

        stage('Verify AWS and SSM') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'clinicflow-aws-credentials',
                    usernameVariable: 'AWS_ACCESS_KEY_ID',
                    passwordVariable: 'AWS_SECRET_ACCESS_KEY'
                )]) {
                    sh '''
                        set -e
                        set +x

                        aws sts get-caller-identity

                        aws ecr get-login-password \
                          --region ${AWS_REGION} > /dev/null

                        INSTANCE_STATUS=$(aws ssm describe-instance-information \
                          --region ${AWS_REGION} \
                          --filters "Key=InstanceIds,Values=${EC2_INSTANCE}" \
                          --query 'InstanceInformationList[0].PingStatus' \
                          --output text)

                        echo "EC2 SSM Status: ${INSTANCE_STATUS}"

                        if [ "$INSTANCE_STATUS" != "Online" ]; then
                            echo "EC2 SSM is not Online."
                            exit 1
                        fi
                    '''
                }
            }
        }

        stage('Push Image to ECR') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'clinicflow-aws-credentials',
                    usernameVariable: 'AWS_ACCESS_KEY_ID',
                    passwordVariable: 'AWS_SECRET_ACCESS_KEY'
                )]) {
                    sh '''
                        set -e
                        set +x

                        aws ecr get-login-password \
                          --region ${AWS_REGION} \
                          | docker login \
                              --username AWS \
                              --password-stdin ${ECR_REGISTRY}

                        docker tag \
                          ${ECR_REPO}:${BUILD_NUMBER} \
                          ${IMAGE_URI}:${BUILD_NUMBER}

                        docker push ${IMAGE_URI}:${BUILD_NUMBER}

                        docker logout ${ECR_REGISTRY}
                    '''
                }
            }
        }

        stage('Deploy to EC2 through SSM') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'clinicflow-aws-credentials',
                    usernameVariable: 'AWS_ACCESS_KEY_ID',
                    passwordVariable: 'AWS_SECRET_ACCESS_KEY'
                )]) {
                    sh '''
                        set -e
                        set +x

                        cat > deploy-ec2.sh <<'DEPLOY_SCRIPT'
#!/bin/bash
set -Eeuo pipefail

TAG="$1"
REGISTRY="$2"
REPOSITORY="$3"

IMAGE="${REGISTRY}/${REPOSITORY}:${TAG}"
ENV_FILE="/root/clinicflow-v8.env"
NGINX_CONFIG="/etc/nginx/sites-enabled/clinicflow"
CA_FILE="/opt/clinicflow/global-bundle.pem"

NEW_CONTAINER="clinicflow-container-v${TAG}"
NEW_PORT=""

NGINX_BACKUP="/tmp/clinicflow-nginx-${TAG}.backup"
SWITCHED=0

echo "=================================="
echo "ClinicFlow deployment: ${TAG}"
echo "=================================="

# Verify existing production configuration.
test -f "$ENV_FILE" || {
    echo "Production environment file missing."
    exit 1
}

test -f "$CA_FILE" || {
    echo "RDS CA certificate missing."
    exit 1
}

test -f "$NGINX_CONFIG" || {
    echo "Nginx configuration missing."
    exit 1
}

# Find an available deployment port.
for PORT in 3004 3005 3006 3007 3008 3009 3010; do
    if ! ss -lnt | grep -qE "127\\.0\\.0\\.1:${PORT}[[:space:]]"; then
        NEW_PORT="$PORT"
        break
    fi
done

if [ -z "$NEW_PORT" ]; then
    echo "No available deployment port."
    exit 1
fi

echo "Selected port: ${NEW_PORT}"

# Capture current Nginx configuration for rollback.
cp -a "$NGINX_CONFIG" "$NGINX_BACKUP"

rollback() {
    trap - EXIT
    STATUS=$?

    if [ "$STATUS" -ne 0 ]; then
        echo "Deployment failed. Starting rollback."

        if [ "$SWITCHED" -eq 1 ]; then
            cp -a "$NGINX_BACKUP" "$NGINX_CONFIG"

            if nginx -t; then
                systemctl reload nginx
                echo "Nginx restored to previous upstream."
            else
                echo "WARNING: Nginx rollback configuration failed."
            fi
        fi

        docker rm -f "$NEW_CONTAINER" 2>/dev/null || true

        echo "Previous application containers were preserved."
    fi

    exit "$STATUS"
}

trap rollback EXIT

# Authenticate using the EC2 instance role.
aws ecr get-login-password \
    --region ap-south-1 \
    | docker login \
        --username AWS \
        --password-stdin "$REGISTRY"

# Pull new application image.
docker pull "$IMAGE"

# Start new container without changing live traffic.
docker rm -f "$NEW_CONTAINER" 2>/dev/null || true

docker run -d \
    --name "$NEW_CONTAINER" \
    --network bridge \
    -p "127.0.0.1:${NEW_PORT}:3000" \
    --env-file "$ENV_FILE" \
    -v "${CA_FILE}:/etc/ssl/certs/rds-global-bundle.pem:ro" \
    --restart unless-stopped \
    "$IMAGE"

# Wait for real application and database health.
HEALTHY=0

for ATTEMPT in $(seq 1 36); do
    if RESPONSE=$(curl -fsS \
        "http://127.0.0.1:${NEW_PORT}/api/health" 2>/dev/null); then

        if echo "$RESPONSE" | jq -e \
            '.ok == true and .databaseConnected == true' >/dev/null; then

            HEALTHY=1
            break
        fi
    fi

    echo "Waiting for application health: ${ATTEMPT}/36"
    sleep 10
done

if [ "$HEALTHY" -ne 1 ]; then
    echo "New application failed health verification."
    docker logs --tail 100 "$NEW_CONTAINER" || true
    exit 1
fi

echo "New application and PostgreSQL are healthy."

# Update only the Nginx upstream.
sed -i -E \
    "s#(server 127\\.0\\.0\\.1:)[0-9]+;#\\1${NEW_PORT};#" \
    "$NGINX_CONFIG"

# Validate configuration before reloading.
if ! nginx -t; then
    echo "Nginx validation failed."
    exit 1
fi

SWITCHED=1
systemctl reload nginx

# Verify traffic through Nginx.
LIVE_HEALTHY=0

for ATTEMPT in $(seq 1 12); do
    if RESPONSE=$(curl -fsS \
        http://127.0.0.1/api/health 2>/dev/null); then

        if echo "$RESPONSE" | jq -e \
            '.ok == true and .databaseConnected == true' >/dev/null; then

            LIVE_HEALTHY=1
            break
        fi
    fi

    sleep 5
done

if [ "$LIVE_HEALTHY" -ne 1 ]; then
    echo "Live Nginx health verification failed."
    exit 1
fi

echo "=================================="
echo "Deployment successful: ${TAG}"
echo "Live port: ${NEW_PORT}"
echo "=================================="

# Successful deployment: disable rollback trap.
trap - EXIT

# Keep only the newest three numeric versions.
# Identify version from each container's image tag.
declare -A KEEP_TAGS

mapfile -t VERSION_TAGS < <(
    docker images "$REGISTRY/$REPOSITORY" \
        --format '{{.Tag}}' \
        | grep -E '^[0-9]+$' \
        | sort -rn \
        | head -n 3
)

for VERSION in "${VERSION_TAGS[@]}"; do
    KEEP_TAGS["$VERSION"]=1
done

echo "Retained image versions: ${VERSION_TAGS[*]}"

# Remove old ClinicFlow containers only after success.
while IFS= read -r CONTAINER; do
    [ -n "$CONTAINER" ] || continue

    CONTAINER_IMAGE=$(docker inspect \
        --format '{{.Config.Image}}' "$CONTAINER")

    CONTAINER_TAG="${CONTAINER_IMAGE##*:}"

    if [[ "$CONTAINER_TAG" =~ ^[0-9]+$ ]] &&
       [[ -z "${KEEP_TAGS[$CONTAINER_TAG]+present}" ]]; then

        echo "Removing old container: $CONTAINER"
        docker rm -f "$CONTAINER"
    fi
done < <(
    docker ps -a \
        --filter "name=clinicflow-container" \
        --format '{{.Names}}'
)

# Remove old local images not used by retained containers.
for VERSION in $(docker images "$REGISTRY/$REPOSITORY" \
    --format '{{.Tag}}' | grep -E '^[0-9]+$' | sort -un); do

    if [[ -z "${KEEP_TAGS[$VERSION]+present}" ]]; then
        echo "Removing old local image: ${VERSION}"
        docker image rm "${REGISTRY}/${REPOSITORY}:${VERSION}" \
            2>/dev/null || true
    fi
done

echo "EC2 version cleanup completed."
DEPLOY_SCRIPT

                        DEPLOY_B64=$(base64 -w 0 deploy-ec2.sh)

                        REMOTE_COMMAND="echo ${DEPLOY_B64} | base64 -d > /tmp/clinicflow-deploy.sh && chmod +x /tmp/clinicflow-deploy.sh && /tmp/clinicflow-deploy.sh ${BUILD_NUMBER} ${ECR_REGISTRY} ${ECR_REPO}"

                        jq -n \
                          --arg command "$REMOTE_COMMAND" \
                          '{commands: [$command]}' \
                          > ssm-parameters.json

                        COMMAND_ID=$(aws ssm send-command \
                          --region ${AWS_REGION} \
                          --instance-ids ${EC2_INSTANCE} \
                          --document-name AWS-RunShellScript \
                          --comment "ClinicFlow deployment ${BUILD_NUMBER}" \
                          --parameters file://ssm-parameters.json \
                          --query 'Command.CommandId' \
                          --output text)

                        echo "SSM Command ID: ${COMMAND_ID}"

                        STATUS="Pending"

                        for ATTEMPT in $(seq 1 90); do
                            STATUS=$(aws ssm get-command-invocation \
                              --region ${AWS_REGION} \
                              --command-id "$COMMAND_ID" \
                              --instance-id ${EC2_INSTANCE} \
                              --query 'Status' \
                              --output text 2>/dev/null || echo "Pending")

                            echo "Deployment status: ${STATUS}"

                            case "$STATUS" in
                                Success)
                                    break
                                    ;;
                                Failed|Cancelled|TimedOut|Cancelling)
                                    aws ssm get-command-invocation \
                                      --region ${AWS_REGION} \
                                      --command-id "$COMMAND_ID" \
                                      --instance-id ${EC2_INSTANCE} \
                                      --query '{Status:Status,Output:StandardOutputContent,Error:StandardErrorContent}' \
                                      --output json || true
                                    exit 1
                                    ;;
                            esac

                            sleep 10
                        done

                        if [ "$STATUS" != "Success" ]; then
                            echo "SSM deployment timed out."
                            exit 1
                        fi

                        aws ssm get-command-invocation \
                          --region ${AWS_REGION} \
                          --command-id "$COMMAND_ID" \
                          --instance-id ${EC2_INSTANCE} \
                          --query 'StandardOutputContent' \
                          --output text

                        echo "EC2 deployment completed successfully."
                    '''
                }
            }
        }

        stage('Clean Old ECR Versions') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'clinicflow-aws-credentials',
                    usernameVariable: 'AWS_ACCESS_KEY_ID',
                    passwordVariable: 'AWS_SECRET_ACCESS_KEY'
                )]) {
                    sh '''
                        set -e
                        set +x

                        # Retain the latest three numeric image tags.
                        TAGS=$(aws ecr describe-images \
                          --region ${AWS_REGION} \
                          --repository-name ${ECR_REPO} \
                          --query 'imageDetails[].imageTags[]' \
                          --output json \
                          | jq -r 'unique[] | select(test("^[0-9]+$"))' \
                          | sort -rn)

                        KEEP=$(printf '%s\n' "$TAGS" | head -n 3)

                        echo "Retained ECR versions:"
                        echo "$KEEP"

                        printf '%s\n' "$TAGS" | while IFS= read -r TAG; do
                            [ -n "$TAG" ] || continue

                            if ! printf '%s\n' "$KEEP" | grep -qx "$TAG"; then
                                echo "Deleting old ECR tag: $TAG"

                                aws ecr batch-delete-image \
                                  --region ${AWS_REGION} \
                                  --repository-name ${ECR_REPO} \
                                  --image-ids imageTag="$TAG"
                            fi
                        done
                    '''
                }
            }
        }
    }

    post {
        success {
            echo '''
            ClinicFlow AI CI/CD completed successfully.
            Tests passed.
            Docker image pushed.
            EC2 deployment verified.
            Nginx switched to the new application.
            Old versions cleaned up.
            '''
        }

        failure {
            echo '''
            ClinicFlow AI pipeline failed.
            Check the failed Jenkins stage and console output.
            The previous production version should remain available.
            '''
        }

        always {
            sh 'rm -f deploy-ec2.sh ssm-parameters.json || true'
            echo "Build number: ${BUILD_NUMBER}"
            echo "Image tag: ${BUILD_NUMBER}"
        }
    }
}
