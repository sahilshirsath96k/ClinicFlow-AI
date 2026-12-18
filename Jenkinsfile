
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
                        set -e
                        aws sts get-caller-identity

                        aws ecr get-login-password \
                          --region ${AWS_REGION} > /dev/null

                        echo "AWS credentials verified."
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

                        echo "Logging in to ECR..."

                        aws ecr get-login-password \
                          --region ${AWS_REGION} \
                          | docker login \
                              --username AWS \
                              --password-stdin ${ECR_REGISTRY}

                        echo "Tagging image..."

                        docker tag \
                          ${ECR_REPO}:${BUILD_NUMBER} \
                          ${IMAGE_URI}:${BUILD_NUMBER}

                        echo "Pushing image..."

                        docker push ${IMAGE_URI}:${BUILD_NUMBER}

                        echo "ECR image push completed."
                    '''
                }
            }
        }

        stage('Deploy through SSM') {
            when {
                expression { false }
            }
            steps {
                echo 'Deployment will be enabled after rollback-safe deployment configuration.'
            }
        }
    }

    post {
        success {
            echo 'ClinicFlow AI CI and ECR push completed successfully!'
        }

        failure {
            echo 'ClinicFlow AI pipeline failed. Check the stage logs.'
        }

        always {
            echo "Build number: ${BUILD_NUMBER}"
        }
    }
}
