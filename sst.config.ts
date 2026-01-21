/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
  app(input) {
    return {
      name: "cicd-monitor",
      removal: input?.stage === "production" ? "retain" : "remove",
      home: "aws",
      providers: { aws: { region: "us-east-1" } }
    };
  },
  async run() {
    // DynamoDB Tables
    const buildsTable = new sst.aws.Dynamo("Builds", {
      fields: { repoName: "string", buildId: "string" },
      primaryIndex: { hashKey: "repoName", rangeKey: "buildId" }
    });

    const statsTable = new sst.aws.Dynamo("DailyStats", {
      fields: { date: "string", repoName: "string" },
      primaryIndex: { hashKey: "date", rangeKey: "repoName" }
    });

    // Slack Webhook URL (store in secrets)
    const slackWebhook = new sst.Secret("SlackWebhookUrl");

    // API Gateway for webhooks
    const api = new sst.aws.ApiGatewayV2("Api");

    // Webhook Handler Lambda
    const webhookHandler = new sst.aws.Function("WebhookHandler", {
      handler: "src/webhook-handler.handler",
      link: [buildsTable, statsTable, slackWebhook],
      timeout: "30 seconds"
    });

    api.route("POST /webhook/github", webhookHandler.arn);
    api.route("POST /webhook/gitlab", webhookHandler.arn);

    // Analytics API Lambda
    const analyticsApi = new sst.aws.Function("AnalyticsApi", {
      handler: "src/analytics-api.handler",
      link: [buildsTable, statsTable],
      timeout: "10 seconds"
    });

    api.route("GET /api/builds", analyticsApi.arn);
    api.route("GET /api/stats", analyticsApi.arn);
    api.route("GET /api/repos", analyticsApi.arn);

    // Static Dashboard
    const dashboard = new sst.aws.StaticSite("Dashboard", {
      path: "frontend",
      environment: {
        API_URL: api.url
      }
    });

    return {
      apiUrl: api.url,
      dashboardUrl: dashboard.url
    };
  }
});
