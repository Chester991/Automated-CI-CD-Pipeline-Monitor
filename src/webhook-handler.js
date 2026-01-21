import { Resource } from "sst";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { parseGithubWebhook, parseGitlabWebhook } from "./utility/parser.js";
import { sendSlackNotification } from "./utility/slack.js";
import { updateDailyStats } from "./utility/analytics.js";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

export async function handler(event) {
    try {
        const path = event.rawPath;
        const body = JSON.parse(event.body);
        const headers = event.headers;

        // Determine source and parse
        let buildData;
        if (path.includes("github")) {
            // Verify GitHub signature (optional but recommended)
            buildData = parseGithubWebhook(body, headers);
        } else if (path.includes("gitlab")) {
            buildData = parseGitlabWebhook(body, headers);
        } else {
            return { statusCode: 400, body: "Unknown webhook source" };
        }

        // Skip non-build events
        if (!buildData) {
            return { statusCode: 200, body: "Event ignored" };
        }

        // Store build in DynamoDB
        await docClient.send(new PutCommand({
            TableName: Resource.Builds.name,
            Item: {
                ...buildData,
                createdAt: new Date().toISOString()
            }
        }));

        // Update daily statistics
        await updateDailyStats(buildData);

        // Send Slack notification for failures
        if (buildData.status === "failure") {
            await sendSlackNotification({
                type: "failure",
                repo: buildData.repoName,
                branch: buildData.branch,
                author: buildData.author,
                message: buildData.commitMessage,
                buildUrl: buildData.buildUrl
            });
        }

        // Check for repeated failures (3+ in a row)
        const recentBuilds = await getRecentBuilds(buildData.repoName, 3);
        const allFailed = recentBuilds.every(b => b.status === "failure");
        if (allFailed && recentBuilds.length >= 3) {
            await sendSlackNotification({
                type: "repeated_failure",
                repo: buildData.repoName,
                count: recentBuilds.length,
                message: "3+ consecutive build failures detected!"
            });
        }

        return {
            statusCode: 200,
            body: JSON.stringify({ message: "Build recorded", buildId: buildData.buildId })
        };

    } catch (error) {
        console.error("Webhook error:", error);
        return { statusCode: 500, body: "Internal error" };
    }
}

async function getRecentBuilds(repoName, limit) {
    const result = await docClient.send(new QueryCommand({
        TableName: Resource.Builds.name,
        KeyConditionExpression: "repoName = :repo",
        ExpressionAttributeValues: { ":repo": repoName },
        ScanIndexForward: false,
        Limit: limit
    }));
    return result.Items || [];
}
