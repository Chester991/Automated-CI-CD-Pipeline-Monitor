import { Resource } from "sst";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, UpdateCommand, QueryCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

export async function updateDailyStats(buildData) {
    const today = new Date().toISOString().split("T")[0];

    await docClient.send(new UpdateCommand({
        TableName: Resource.DailyStats.name,
        Key: { date: today, repoName: buildData.repoName },
        UpdateExpression: `
      SET totalBuilds = if_not_exists(totalBuilds, :zero) + :one,
          successCount = if_not_exists(successCount, :zero) + :success,
          failureCount = if_not_exists(failureCount, :zero) + :failure,
          lastUpdated = :now
    `,
        ExpressionAttributeValues: {
            ":zero": 0,
            ":one": 1,
            ":success": buildData.status === "success" ? 1 : 0,
            ":failure": buildData.status === "failure" ? 1 : 0,
            ":now": new Date().toISOString()
        }
    }));
}

export async function getStatsForPeriod(startDate, endDate) {
    const result = await docClient.send(new ScanCommand({
        TableName: Resource.DailyStats.name,
        FilterExpression: "#d BETWEEN :start AND :end",
        ExpressionAttributeNames: { "#d": "date" },
        ExpressionAttributeValues: { ":start": startDate, ":end": endDate }
    }));

    return result.Items || [];
}

export async function getBuildsForRepo(repoName, limit = 50) {
    const result = await docClient.send(new QueryCommand({
        TableName: Resource.Builds.name,
        KeyConditionExpression: "repoName = :repo",
        ExpressionAttributeValues: { ":repo": repoName },
        ScanIndexForward: false,
        Limit: limit
    }));

    return result.Items || [];
}

export async function getAllRepos() {
    const result = await docClient.send(new ScanCommand({
        TableName: Resource.Builds.name,
        ProjectionExpression: "repoName"
    }));

    const repos = [...new Set((result.Items || []).map(i => i.repoName))];
    return repos;
}

export function calculateAnalytics(builds) {
    if (!builds.length) return null;

    const total = builds.length;
    const successes = builds.filter(b => b.status === "success").length;
    const failures = builds.filter(b => b.status === "failure").length;
    const cancelled = builds.filter(b => b.status === "cancelled").length;
    const pending = builds.filter(b => b.status === "pending").length;
    const durations = builds.filter(b => b.duration).map(b => b.duration);
    const avgDuration = durations.length
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : 0;

    // Calculate trend (comparing last 10 vs previous 10)
    const recent = builds.slice(0, 10);
    const previous = builds.slice(10, 20);
    const recentSuccessRate = recent.length > 0
        ? recent.filter(b => b.status === "success").length / recent.length
        : 0;
    const previousSuccessRate = previous.length > 0
        ? previous.filter(b => b.status === "success").length / previous.length
        : 0;
    const trend = recentSuccessRate - previousSuccessRate;

    return {
        totalBuilds: total,
        successCount: successes,
        failureCount: failures,
        cancelledCount: cancelled,
        pendingCount: pending,
        successRate: ((successes / total) * 100).toFixed(1),
        failureRate: ((failures / total) * 100).toFixed(1),
        avgDurationSeconds: avgDuration,
        avgDurationFormatted: formatDuration(avgDuration),
        trend: trend > 0 ? "improving" : trend < 0 ? "declining" : "stable",
        trendValue: (trend * 100).toFixed(1)
    };
}

function formatDuration(seconds) {
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins < 60) return `${mins}m ${secs}s`;
    const hours = Math.floor(mins / 60);
    const remainingMins = mins % 60;
    return `${hours}h ${remainingMins}m`;
}

/**
 * Get aggregated statistics across all repos for a date range
 */
export async function getAggregatedStats(days = 7) {
    const endDate = new Date().toISOString().split("T")[0];
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    const stats = await getStatsForPeriod(startDate, endDate);

    let totalBuilds = 0;
    let totalSuccess = 0;
    let totalFailure = 0;
    const repoStats = {};

    stats.forEach(s => {
        totalBuilds += s.totalBuilds || 0;
        totalSuccess += s.successCount || 0;
        totalFailure += s.failureCount || 0;

        if (!repoStats[s.repoName]) {
            repoStats[s.repoName] = { builds: 0, success: 0, failure: 0 };
        }
        repoStats[s.repoName].builds += s.totalBuilds || 0;
        repoStats[s.repoName].success += s.successCount || 0;
        repoStats[s.repoName].failure += s.failureCount || 0;
    });

    return {
        totalBuilds,
        totalSuccess,
        totalFailure,
        overallSuccessRate: totalBuilds > 0 ? ((totalSuccess / totalBuilds) * 100).toFixed(1) : "0",
        repoStats,
        period: { startDate, endDate, days }
    };
}
