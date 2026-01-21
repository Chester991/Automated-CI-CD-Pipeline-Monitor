import { getBuildsForRepo, getStatsForPeriod, getAllRepos, calculateAnalytics } from "./utility/analytics.js";

export async function handler(event) {
    const path = event.rawPath;
    const params = event.queryStringParameters || {};

    try {
        if (path === "/api/builds") {
            const repo = params.repo;
            if (!repo) {
                return response(400, { error: "repo parameter required" });
            }
            const builds = await getBuildsForRepo(repo, parseInt(params.limit) || 50);
            return response(200, { builds, analytics: calculateAnalytics(builds) });
        }

        if (path === "/api/stats") {
            const days = parseInt(params.days) || 7;
            const endDate = new Date().toISOString().split("T")[0];
            const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
            const stats = await getStatsForPeriod(startDate, endDate);
            return response(200, { stats, startDate, endDate });
        }

        if (path === "/api/repos") {
            const repos = await getAllRepos();
            return response(200, { repos });
        }

        return response(404, { error: "Not found" });

    } catch (error) {
        console.error("API error:", error);
        return response(500, { error: "Internal error" });
    }
}

function response(statusCode, body) {
    return {
        statusCode,
        headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*"
        },
        body: JSON.stringify(body)
    };
}
