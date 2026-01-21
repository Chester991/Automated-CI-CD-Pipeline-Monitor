# Automated CI/CD Pipeline Monitor - Setup Guide

A serverless monitoring system that tracks GitHub/GitLab builds, sends Slack notifications, and provides analytics on deployment patterns.

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js 18+** - [Download here](https://nodejs.org/)
- **AWS CLI** - [Installation guide](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)
- **AWS Account** with appropriate permissions

## 🚀 Quick Start

### 1. Install Dependencies

```bash
cd cicd-monitor
npm install
```

### 2. Configure AWS Credentials

If you haven't already configured AWS CLI:

```bash
aws configure
```

Enter your:
- AWS Access Key ID
- AWS Secret Access Key
- Default region (e.g., `us-east-1`)
- Default output format (e.g., `json`)

### 3. Set Up Slack Webhook (Optional)

To receive Slack notifications for build failures:

1. Go to [Slack API](https://api.slack.com/apps)
2. Create a new app or use an existing one
3. Add "Incoming Webhooks" feature
4. Create a new webhook for your channel
5. Copy the webhook URL

Set the secret in SST:

```bash
npx sst secret set SlackWebhookUrl "https://hooks.slack.com/services/XXX/YYY/ZZZ"
```

### 4. Deploy to AWS

```bash
# Development deployment
npx sst dev

# Production deployment
npx sst deploy --stage prod
```

After deployment, SST will output:
- `apiUrl` - Your API Gateway endpoint
- `dashboardUrl` - Your dashboard URL

## ⚙️ Configure Webhooks

### GitHub Webhook Setup

1. Go to your GitHub repository → **Settings** → **Webhooks** → **Add webhook**
2. Configure:
   - **Payload URL**: `https://your-api-url/webhook/github`
   - **Content type**: `application/json`
   - **Secret**: (optional, for signature verification)
   - **Events**: Select "Workflow runs" and "Check runs"
3. Click **Add webhook**

### GitLab Webhook Setup

1. Go to your GitLab project → **Settings** → **Webhooks**
2. Configure:
   - **URL**: `https://your-api-url/webhook/gitlab`
   - **Trigger**: ✅ Pipeline events
   - **SSL verification**: Enable
3. Click **Add webhook**

## 🧪 Testing

### Test Webhook Manually

```bash
curl -X POST https://your-api-url/webhook/github \
  -H "Content-Type: application/json" \
  -H "x-github-event: workflow_run" \
  -d '{
    "action": "completed",
    "workflow_run": {
      "id": 12345,
      "name": "CI",
      "head_branch": "main",
      "head_sha": "abc123",
      "conclusion": "failure",
      "actor": { "login": "testuser" },
      "run_started_at": "2026-01-20T10:00:00Z",
      "updated_at": "2026-01-20T10:05:00Z",
      "html_url": "https://github.com/owner/repo/actions/runs/12345"
    },
    "repository": { "full_name": "owner/repo" }
  }'
```

### Expected Response

```json
{
  "message": "Build recorded",
  "buildId": "12345"
}
```

## 🔧 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/webhook/github` | POST | Receive GitHub webhooks |
| `/webhook/gitlab` | POST | Receive GitLab webhooks |
| `/api/builds?repo=owner/repo` | GET | Get builds for a repository |
| `/api/stats?days=7` | GET | Get aggregated statistics |
| `/api/repos` | GET | List all tracked repositories |

## 📊 Database Schema

### Builds Table

| Field | Type | Description |
|-------|------|-------------|
| `repoName` | String | Repository full name (partition key) |
| `buildId` | String | Unique build ID (sort key) |
| `status` | String | success, failure, pending, cancelled |
| `branch` | String | Branch name |
| `commitSha` | String | Commit SHA |
| `author` | String | Commit author |
| `duration` | Number | Build duration in seconds |
| `source` | String | github or gitlab |

### DailyStats Table

| Field | Type | Description |
|-------|------|-------------|
| `date` | String | Date (partition key) |
| `repoName` | String | Repository name (sort key) |
| `totalBuilds` | Number | Total builds for the day |
| `successCount` | Number | Successful builds |
| `failureCount` | Number | Failed builds |

## 🛠️ Troubleshooting

### Webhooks Not Working

1. Check AWS CloudWatch Logs for the WebhookHandler Lambda
2. Verify the webhook URL is correct
3. Ensure the webhook is configured for the right events
4. Check GitHub/GitLab webhook delivery logs

### Slack Notifications Not Sending

1. Verify the Slack webhook URL is set: `npx sst secret list`
2. Check CloudWatch Logs for Slack API errors
3. Test the webhook URL manually:
   ```bash
   curl -X POST "your-slack-webhook-url" \
     -H "Content-Type: application/json" \
     -d '{"text": "Test message"}'
   ```

### Dashboard Not Loading Data

1. Check browser console for API errors
2. Verify CORS is enabled (check API Gateway settings)
3. Ensure the API URL is correctly configured
4. Check CloudWatch Logs for the AnalyticsApi Lambda

## 🧹 Cleanup

To remove all deployed resources:

```bash
# Remove development stage
npx sst remove

# Remove production stage
npx sst remove --stage prod
```

## 📈 Monitoring Costs

This serverless architecture is cost-effective:

| Service | Free Tier | Estimated Monthly Cost |
|---------|-----------|------------------------|
| Lambda | 1M requests/month | ~$0 for small usage |
| API Gateway | 1M requests/month | ~$0 for small usage |
| DynamoDB | 25GB storage | ~$0 for small usage |
| S3 + CloudFront | 50GB transfer | ~$0 for small usage |

## 🔒 Security Recommendations

1. **Enable GitHub webhook signature verification** - Add a secret to your webhook and verify it in the Lambda
2. **Use AWS WAF** - Protect your API Gateway from abuse
3. **Enable CloudTrail** - Monitor API activity
4. **Restrict IAM permissions** - Use least-privilege access


---

Built with ❤️ using SST and AWS Serverless