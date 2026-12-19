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

        stage('Verify AWS Credentials and SSM') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'clinicflow-aws-credentials',
                    usernameVariable: 'AWS_ACCESS_KEY_ID',
                    passwordVariable: 'AWS_SECRET_ACCESS_KEY'
                )]) {
                    sh '''
                        set -e
                        set +x

                        echo "=== AWS IDENTITY ==="

                        aws sts get-caller-identity

                        echo "=== ECR ACCESS ==="

                        aws ecr get-login-password \
                          --region ${AWS_REGION} > /dev/null

                        echo "ECR access verified."

                        echo "=== SSM INSTANCE STATUS ==="

                        INSTANCE_STATUS=$(aws ssm describe-instance-information \
                          --region ${AWS_REGION} \
                          --filters "Key=InstanceIds,Values=${EC2_INSTANCE}" \
                          --query 'InstanceInformationList[0].PingStatus' \
                          --output text)

                        echo "EC2 SSM Status: ${INSTANCE_STATUS}"

                        if [ "${INSTANCE_STATUS}" != "Online" ]; then
                            echo "EC2 instance is not Online in SSM."
                            exit 1
                        fi

                        echo "SSM connectivity verified."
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

                        echo "=== LOGIN TO ECR ==="

                        aws ecr get-login-password \
                          --region ${AWS_REGION} \
                          | docker login \
                              --username AWS \
                              --password-stdin ${ECR_REGISTRY}

                        echo "=== TAG IMAGE ==="

                        docker tag \
                          ${ECR_REPO}:${BUILD_NUMBER} \
                          ${IMAGE_URI}:${BUILD_NUMBER}

                        echo "=== PUSH IMAGE ==="

                        docker push ${IMAGE_URI}:${BUILD_NUMBER}

                        echo "Image successfully pushed."

                        docker logout ${ECR_REGISTRY}
                    '''
                }
            }
        }

    }

    post {

        success {
            echo '''
            ClinicFlow AI CI pipeline completed successfully.

            Application tests passed.
            Docker image built.
            AWS credentials verified.
            EC2 SSM status verified.
            Image pushed to ECR.

            Production deployment is not enabled yet.
            '''
        }

        failure {
            echo '''
            ClinicFlow AI pipeline failed.
            Check the failed stage in Jenkins console output.
            Production deployment was not performed.
            '''
        }

        always {
            echo "Build number: ${BUILD_NUMBER}"
            echo "Image tag: ${BUILD_NUMBER}"
        }
    }
}
