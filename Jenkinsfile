pipeline {
    agent any

    environment {
        AWS_REGION    = 'ap-south-1'
        AWS_ACCOUNT   = '469465348676'
        ECR_REPO      = 'clinicflow-ai'
        EC2_INSTANCE  = 'i-067664014eb97abf9'

        ECR_REGISTRY  = "${AWS_ACCOUNT}.dkr.ecr.${AWS_REGION}.amazonaws.com"
        IMAGE_URI     = "${AWS_ACCOUNT}.dkr.ecr.${AWS_REGION}.amazonaws.com/clinicflow-ai"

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
                    docker build \
                      -t ${ECR_REPO}:${BUILD_NUMBER} \
                      .
                '''
            }
        }
        
        stage('Verify AWS Credentials') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'clinicflow-aws-credentials',
                    usernameVariable: 'AWS_ACCESS_KEY_ID',
                    passwordVariable: 'AWS_SECRET_ACCESS_KEY'
                )]) {
                    sh '''
                        aws sts get-caller-identity
                        aws ecr describe-repositories \
                          --repository-names clinicflow-ai \
                          --region ap-south-1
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
                        aws ecr get-login-password \
                          --region ${AWS_REGION} \
                        | docker login \
                          --username AWS \
                          --password-stdin ${ECR_REGISTRY}

                        docker tag \
                          ${ECR_REPO}:${BUILD_NUMBER} \
                          ${IMAGE_URI}:${BUILD_NUMBER}

                        docker push ${IMAGE_URI}:${BUILD_NUMBER}
                    '''
                }
            }
        }

        stage('Deploy through SSM') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'clinicflow-aws-credentials',
                    usernameVariable: 'AWS_ACCESS_KEY_ID',
                    passwordVariable: 'AWS_SECRET_ACCESS_KEY'
                )]) {
                    sh '''
                        set -e

                        jq -n \
                          --arg registry "${ECR_REGISTRY}" \
                          --arg image "${IMAGE_URI}:${BUILD_NUMBER}" \
                          '{
                            commands: [
                              "set -e",
                              "test -f /opt/clinicflow/.env",
                              "aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin " + $registry,
                              "docker pull " + $image,
                              "docker rm -f clinicflow-container || true",
                              "docker run -d --name clinicflow-container --restart unless-stopped --env-file /opt/clinicflow/.env -p 127.0.0.1:3000:3000 " + $image,
                              "curl -fsS http://127.0.0.1:3000/api/health"
                            ]
                          }' > ssm-params.json

                        COMMAND_ID=$(aws ssm send-command \
                          --instance-ids "${EC2_INSTANCE}" \
                          --document-name "AWS-RunShellScript" \
                          --parameters file://ssm-params.json \
                          --region "${AWS_REGION}" \
                          --query "Command.CommandId" \
                          --output text)

                        echo "SSM Command ID: ${COMMAND_ID}"

                        for i in $(seq 1 60); do
                            STATUS=$(aws ssm get-command-invocation \
                              --command-id "${COMMAND_ID}" \
                              --instance-id "${EC2_INSTANCE}" \
                              --region "${AWS_REGION}" \
                              --query "Status" \
                              --output text 2>/dev/null || echo "Pending")

                            echo "Deployment status: ${STATUS}"

                            if [ "${STATUS}" = "Success" ]; then
                                exit 0
                            fi

                            if [ "${STATUS}" = "Failed" ] || \
                               [ "${STATUS}" = "Cancelled" ] || \
                               [ "${STATUS}" = "TimedOut" ]; then
                                aws ssm get-command-invocation \
                                  --command-id "${COMMAND_ID}" \
                                  --instance-id "${EC2_INSTANCE}" \
                                  --region "${AWS_REGION}"
                                exit 1
                            fi

                            sleep 5
                        done

                        echo "Deployment timed out."
                        exit 1
                    '''
                }
            }
        }
    }

    post {
        success {
            echo 'ClinicFlow AI CI/CD pipeline completed successfully!'
        }

        failure {
            echo 'ClinicFlow AI pipeline failed. Check the stage logs.'
        }

        always {
            echo "Build number: ${BUILD_NUMBER}"
        }
    }
}

