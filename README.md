# Automated CI/CD Pipeline Monitor 🔔

A simple tool that watches your GitHub/GitLab builds and tells you when something breaks.

## What does this do?

Ever push code and wonder if the build passed? This project:

- **Watches** your GitHub/GitLab pipelines in real-time
- **Alerts you** on Slack when a build fails
- **Shows a dashboard** with all your build history and stats
- **Warns you** if builds keep failing repeatedly (3+ times in a row)

No more checking GitHub manually!

---

## Before You Start

You'll need:

1. **Node.js 18+** - [Download here](https://nodejs.org/)
2. **An AWS account** - [Sign up free](https://aws.amazon.com/) (this runs on AWS)
3. **AWS CLI** - [Install guide](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)

---

## Setup (5 minutes)

### 1. Get your AWS keys ready

Go to AWS Console → Click your name (top right) → Security Credentials → Create Access Key

Then open your terminal and run:

```bash
aws configure
```

It'll ask for:
- Access Key ID (paste it)
- Secret Access Key (paste it)
- Region: `us-east-1`
- Output: `json`

### 2. Install the project

```bash
cd cicd-monitor
npm install
```

### 3. Deploy to AWS

```bash
npx sst deploy --stage prod
```

Wait a couple minutes. When it's done, you'll see something like:

```
✔ Complete
   apiUrl: https://abc123.execute-api.us-east-1.amazonaws.com
   dashboardUrl: https://xyz789.cloudfront.net
```

**Save these URLs!** You'll need them.

### 4. Connect to GitHub

1. Go to your GitHub repo → Settings → Webhooks → Add webhook
2. Payload URL: `https://YOUR-API-URL/webhook/github`
3. Content type: `application/json`
4. Select events: ✅ Workflow runs
5. Click Add webhook

### 5. (Optional) Setup Slack alerts

Want notifications when builds fail?

```bash
npx sst secret set SlackWebhookUrl "https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK"
```

---

## Using It

**Dashboard**: Open the `dashboardUrl` from step 3 in your browser. That's your monitoring dashboard!

**Slack**: If you set it up, you'll get messages like this when builds fail:

> ❌ Build Failed
> Repository: your-org/your-repo
> Branch: main
> Author: someone

---

## How It Works

```
You push code to GitHub
        ↓
GitHub runs your CI pipeline
        ↓
GitHub sends us a webhook
        ↓
We save the result & send Slack alert if it failed
        ↓
You see everything on the dashboard
```

## Common Issues

**"Access Denied" errors?**
→ Make sure your AWS credentials are correct. Run `aws configure` again.

**Webhook not working?**
→ Check the URL is exactly right. Should be `https://your-url/webhook/github`

**No Slack messages?**
→ Make sure you ran the `sst secret set` command with a valid Slack webhook URL.

---

## Removing It

Want to take everything down?

```bash
npx sst remove --stage prod
```

This deletes all AWS resources (no more charges).

---

## Costs

This is super cheap (or free) for small projects:

- Lambda: Free for first 1M requests/month
- DynamoDB: Free for first 25GB
- API Gateway: Free for first 1M requests/month

You'll probably pay $0 unless you have thousands of builds.

---

## Questions?

Open an issue on GitHub or check the [detailed setup guide](docs/setup-guide.md).

Built with ❤️ using SST and AWS
