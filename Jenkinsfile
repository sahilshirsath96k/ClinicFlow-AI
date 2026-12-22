
pipeline {
    agent any

    environment {
        AWS_REGION   = 'ap-south-1'
        AWS_ACCOUNT  = '469465348676'
        ECR_REPO     = 'clinicflow-ai'
        EC2_INSTANCE = 'i-067664014eb97abf9'
        ECR_REGISTRY = "${AWS_ACCOUNT}.dkr.ecr.${AWS_REGION}.amazonaws.com"
        IMAGE_URI    = "${AWS_ACCOUNT}.dkr.ecr.${AWS_REGION}.amazonaws.com/clinicflow-ai"
    }

    options {
        disableConcurrentBuilds()
        timestamps()
    }

    stages {
        stage('Checkout & Build') {
            steps {
                checkout scm
                sh '''
                    set -e
                    bun install --frozen-lockfile
                    bun run lint
                    bun run test
                    bun run build
                '''
            }
        }

        stage('Build Docker Image') {
            steps {
                sh 'docker build -t ${ECR_REPO}:${BUILD_NUMBER} .'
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

                        aws ecr get-login-password --region "$AWS_REGION" |
                            docker login --username AWS --password-stdin "$ECR_REGISTRY"

                        docker tag "$ECR_REPO:$BUILD_NUMBER" "$IMAGE_URI:$BUILD_NUMBER"
                        docker push "$IMAGE_URI:$BUILD_NUMBER"
                        docker logout "$ECR_REGISTRY"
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
IMAGE="$REGISTRY/$REPOSITORY:$TAG"

ENV_FILE="/root/clinicflow-v8.env"
CA_FILE="/opt/clinicflow/global-bundle.pem"
NGINX_CONFIG="/etc/nginx/sites-enabled/clinicflow"
NEW_CONTAINER="clinicflow-container-v${TAG}"
BACKUP="/tmp/clinicflow-nginx-${TAG}.backup"
NEW_PORT=""
SWITCHED=0

echo "Deploying ClinicFlow version $TAG"

# Verify production configuration.
for FILE in "$ENV_FILE" "$CA_FILE" "$NGINX_CONFIG"; do
    test -f "$FILE" || {
        echo "Required file missing: $FILE"
        exit 1
    }
done

# Select an available port.
for PORT in 3004 3005 3006 3007 3008 3009 3010; do
    if ! ss -lnt | grep -qE "127\\.0\\.0\\.1:${PORT}[[:space:]]"; then
        NEW_PORT="$PORT"
        break
    fi
done

test -n "$NEW_PORT" || {
    echo "No available deployment port."
    exit 1
}

cp -a "$NGINX_CONFIG" "$BACKUP"

rollback() {
    STATUS=$?
    trap - EXIT

    if [ "$STATUS" -ne 0 ]; then
        echo "Deployment failed. Rolling back."

        if [ "$SWITCHED" -eq 1 ]; then
            cp -a "$BACKUP" "$NGINX_CONFIG"
            nginx -t && systemctl reload nginx || true
        fi

        docker rm -f "$NEW_CONTAINER" 2>/dev/null || true
        echo "Previous application containers preserved."
    fi

    exit "$STATUS"
}

trap rollback EXIT

# Pull and start the new application.
aws ecr get-login-password --region ap-south-1 |
    docker login --username AWS --password-stdin "$REGISTRY"

docker pull "$IMAGE"
docker rm -f "$NEW_CONTAINER" 2>/dev/null || true

docker run -d \
    --name "$NEW_CONTAINER" \
    --network bridge \
    -p "127.0.0.1:${NEW_PORT}:3000" \
    --env-file "$ENV_FILE" \
    -v "$CA_FILE:/etc/ssl/certs/rds-global-bundle.pem:ro" \
    --restart unless-stopped \
    "$IMAGE"

# Verify application and PostgreSQL health.
HEALTHY=0

for ATTEMPT in $(seq 1 36); do
    RESPONSE=$(curl -fsS "http://127.0.0.1:${NEW_PORT}/api/health" 2>/dev/null || true)

    if echo "$RESPONSE" | jq -e \
        '.ok == true and .databaseConnected == true' >/dev/null 2>&1; then
        HEALTHY=1
        break
    fi

    echo "Waiting for application health: $ATTEMPT/36"
    sleep 10
done

if [ "$HEALTHY" -ne 1 ]; then
    docker logs --tail 100 "$NEW_CONTAINER" || true
    echo "Application health verification failed."
    exit 1
fi

# Switch Nginx to the new application.
sed -i -E \
    "s#(server 127\\.0\\.0\\.1:)[0-9]+;#\\1${NEW_PORT};#" \
    "$NGINX_CONFIG"

nginx -t

SWITCHED=1
systemctl reload nginx

# Verify production traffic.
LIVE_HEALTHY=0

for ATTEMPT in $(seq 1 12); do
    RESPONSE=$(curl -fsS http://127.0.0.1/api/health 2>/dev/null || true)

    if echo "$RESPONSE" | jq -e \
        '.ok == true and .databaseConnected == true' >/dev/null 2>&1; then
        LIVE_HEALTHY=1
        break
    fi

    sleep 5
done

test "$LIVE_HEALTHY" -eq 1 || {
    echo "Live Nginx health verification failed."
    exit 1
}

# Deployment successful.
trap - EXIT

echo "Deployment successful: $TAG on port $NEW_PORT"

# Retain the newest three local image versions.
mapfile -t VERSIONS < <(
    docker images "$REGISTRY/$REPOSITORY" \
        --format '{{.Tag}}' |
        grep -E '^[0-9]+$' |
        sort -rn |
        head -n 3
)

declare -A KEEP
for VERSION in "${VERSIONS[@]}"; do
    KEEP["$VERSION"]=1
done

# Remove old ClinicFlow containers.
while read -r CONTAINER; do
    [ -n "$CONTAINER" ] || continue

    CONTAINER_IMAGE=$(docker inspect --format '{{.Config.Image}}' "$CONTAINER")
    CONTAINER_TAG="${CONTAINER_IMAGE##*:}"

    if [[ "$CONTAINER_TAG" =~ ^[0-9]+$ ]] &&
       [[ -z "${KEEP[$CONTAINER_TAG]+present}" ]]; then
        docker rm -f "$CONTAINER"
    fi
done < <(
    docker ps -a --filter "name=clinicflow-container" --format '{{.Names}}'
)

# Remove old local images.
while read -r VERSION; do
    [ -n "$VERSION" ] || continue

    if [[ -z "${KEEP[$VERSION]+present}" ]]; then
        docker image rm "$REGISTRY/$REPOSITORY:$VERSION" 2>/dev/null || true
    fi
done < <(
    docker images "$REGISTRY/$REPOSITORY" \
        --format '{{.Tag}}' | grep -E '^[0-9]+$' | sort -un
)

docker logout "$REGISTRY" || true
echo "EC2 cleanup completed."
DEPLOY_SCRIPT

                        DEPLOY_B64=$(base64 -w 0 deploy-ec2.sh)

                        REMOTE_COMMAND="echo ${DEPLOY_B64} | base64 -d > /tmp/clinicflow-deploy.sh && chmod +x /tmp/clinicflow-deploy.sh && /tmp/clinicflow-deploy.sh ${BUILD_NUMBER} ${ECR_REGISTRY} ${ECR_REPO}"

                        jq -n --arg command "$REMOTE_COMMAND" \
                            '{commands: [$command]}' > ssm-parameters.json

                        COMMAND_ID=$(aws ssm send-command \
                            --region "$AWS_REGION" \
                            --instance-ids "$EC2_INSTANCE" \
                            --document-name AWS-RunShellScript \
                            --comment "ClinicFlow deployment ${BUILD_NUMBER}" \
                            --parameters file://ssm-parameters.json \
                            --query 'Command.CommandId' \
                            --output text)

                        STATUS="Pending"

                        for ATTEMPT in $(seq 1 90); do
                            STATUS=$(aws ssm get-command-invocation \
                                --region "$AWS_REGION" \
                                --command-id "$COMMAND_ID" \
                                --instance-id "$EC2_INSTANCE" \
                                --query 'Status' \
                                --output text 2>/dev/null || echo "Pending")

                            echo "Deployment status: $STATUS"

                            case "$STATUS" in
                                Success) break ;;
                                Failed|Cancelled|TimedOut|Cancelling)
                                    aws ssm get-command-invocation \
                                        --region "$AWS_REGION" \
                                        --command-id "$COMMAND_ID" \
                                        --instance-id "$EC2_INSTANCE" \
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
                            --region "$AWS_REGION" \
                            --command-id "$COMMAND_ID" \
                            --instance-id "$EC2_INSTANCE" \
                            --query 'StandardOutputContent' \
                            --output text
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

                        TAGS=$(aws ecr describe-images \
                            --region "$AWS_REGION" \
                            --repository-name "$ECR_REPO" \
                            --query 'imageDetails[].imageTags[]' \
                            --output json |
                            jq -r 'unique[] | select(test("^[0-9]+$"))' |
                            sort -rn)

                        KEEP=$(printf '%s\\n' "$TAGS" | head -n 3)

                        echo "Retained ECR versions:"
                        echo "$KEEP"

                        while read -r TAG; do
                            [ -n "$TAG" ] || continue

                            if ! printf '%s\\n' "$KEEP" | grep -qx "$TAG"; then
                                echo "Deleting old ECR version: $TAG"

                                aws ecr batch-delete-image \
                                    --region "$AWS_REGION" \
                                    --repository-name "$ECR_REPO" \
                                    --image-ids imageTag="$TAG"
                            fi
                        done <<< "$TAGS"
                    '''
                }
            }
        }
    }

    post {
        success {
            echo "ClinicFlow AI CI/CD completed successfully."
        }

        failure {
            echo "ClinicFlow AI pipeline failed. Check Jenkins console output."
        }

        always {
            sh 'rm -f deploy-ec2.sh ssm-parameters.json || true'
            echo "Build: ${BUILD_NUMBER}"
        }
    }
}
