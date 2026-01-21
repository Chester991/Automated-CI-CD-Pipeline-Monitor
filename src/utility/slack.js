import { Resource } from "sst";

export async function sendSlackNotification({ type, repo, branch, author, message, buildUrl, count }) {
    const webhookUrl = Resource.SlackWebhookUrl.value;
    if (!webhookUrl) {
        console.log("Slack webhook not configured");
        return;
    }

    let slackMessage;

    if (type === "failure") {
        slackMessage = {
            blocks: [
                {
                    type: "header",
                    text: { type: "plain_text", text: "❌ Build Failed", emoji: true }
                },
                {
                    type: "section",
                    fields: [
                        { type: "mrkdwn", text: `*Repository:*\n${repo}` },
                        { type: "mrkdwn", text: `*Branch:*\n${branch}` },
                        { type: "mrkdwn", text: `*Author:*\n${author}` },
                        { type: "mrkdwn", text: `*Commit:*\n${message?.substring(0, 50) || "N/A"}` }
                    ]
                },
                {
                    type: "actions",
                    elements: [
                        {
                            type: "button",
                            text: { type: "plain_text", text: "View Build" },
                            url: buildUrl,
                            style: "danger"
                        }
                    ]
                }
            ]
        };
    } else if (type === "repeated_failure") {
        slackMessage = {
            blocks: [
                {
                    type: "header",
                    text: { type: "plain_text", text: "🚨 ALERT: Repeated Failures", emoji: true }
                },
                {
                    type: "section",
                    text: {
                        type: "mrkdwn",
                        text: `*${repo}* has failed ${count}+ times in a row!\n\nImmediate investigation recommended.`
                    }
                }
            ]
        };
    } else if (type === "success") {
        slackMessage = {
            blocks: [
                {
                    type: "header",
                    text: { type: "plain_text", text: "✅ Build Succeeded", emoji: true }
                },
                {
                    type: "section",
                    fields: [
                        { type: "mrkdwn", text: `*Repository:*\n${repo}` },
                        { type: "mrkdwn", text: `*Branch:*\n${branch}` }
                    ]
                }
            ]
        };
    } else if (type === "recovery") {
        slackMessage = {
            blocks: [
                {
                    type: "header",
                    text: { type: "plain_text", text: "🎉 Build Recovered", emoji: true }
                },
                {
                    type: "section",
                    text: {
                        type: "mrkdwn",
                        text: `*${repo}* is building successfully again after previous failures!`
                    }
                }
            ]
        };
    }

    if (!slackMessage) {
        console.log("Unknown notification type:", type);
        return;
    }

    try {
        const response = await fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(slackMessage)
        });

        if (!response.ok) {
            console.error("Slack notification failed:", response.status);
        }
    } catch (error) {
        console.error("Slack error:", error);
    }
}

/**
 * Format a build summary for Slack
 */
export function formatBuildSummary(builds) {
    const total = builds.length;
    const failures = builds.filter(b => b.status === "failure").length;
    const successes = builds.filter(b => b.status === "success").length;

    return {
        blocks: [
            {
                type: "header",
                text: { type: "plain_text", text: "📊 Build Summary", emoji: true }
            },
            {
                type: "section",
                fields: [
                    { type: "mrkdwn", text: `*Total Builds:*\n${total}` },
                    { type: "mrkdwn", text: `*Success Rate:*\n${total > 0 ? ((successes / total) * 100).toFixed(1) : 0}%` },
                    { type: "mrkdwn", text: `*Successes:*\n${successes}` },
                    { type: "mrkdwn", text: `*Failures:*\n${failures}` }
                ]
            }
        ]
    };
}
