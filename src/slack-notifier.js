import { sendSlackNotification } from "./utility/slack.js";

/**
 * Slack Notifier - Standalone Lambda for sending notifications
 * This can be invoked directly or used via SNS
 */
export async function handler(event) {
    try {
        // Handle SNS-triggered events
        if (event.Records) {
            for (const record of event.Records) {
                const message = JSON.parse(record.Sns?.Message || record.body);
                await sendSlackNotification(message);
            }
            return { statusCode: 200, body: "Notifications sent" };
        }

        // Handle direct invocation
        const body = typeof event.body === "string" ? JSON.parse(event.body) : event.body || event;
        await sendSlackNotification(body);

        return {
            statusCode: 200,
            body: JSON.stringify({ message: "Notification sent successfully" })
        };
    } catch (error) {
        console.error("Slack notifier error:", error);
        return { statusCode: 500, body: "Failed to send notification" };
    }
}
