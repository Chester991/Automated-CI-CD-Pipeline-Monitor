/**
 * Parse GitHub workflow_run webhook
 */
export function parseGithubWebhook(payload, headers) {
    const eventType = headers["x-github-event"];

    // Only process workflow_run and check_run events
    if (eventType === "workflow_run") {
        const run = payload.workflow_run;
        if (!run) return null;

        return {
            repoName: payload.repository.full_name,
            buildId: String(run.id),
            status: mapGithubStatus(run.conclusion || run.status),
            branch: run.head_branch,
            commitSha: run.head_sha,
            commitMessage: run.head_commit?.message || "",
            author: run.actor?.login || "unknown",
            startTime: run.run_started_at,
            endTime: run.updated_at,
            duration: calculateDuration(run.run_started_at, run.updated_at),
            workflow: run.name,
            source: "github",
            buildUrl: run.html_url
        };
    }

    if (eventType === "check_run") {
        const check = payload.check_run;
        if (!check || payload.action !== "completed") return null;

        return {
            repoName: payload.repository.full_name,
            buildId: String(check.id),
            status: mapGithubStatus(check.conclusion),
            branch: check.check_suite?.head_branch || "unknown",
            commitSha: check.head_sha,
            commitMessage: "",
            author: check.check_suite?.head_commit?.author?.name || "unknown",
            startTime: check.started_at,
            endTime: check.completed_at,
            duration: calculateDuration(check.started_at, check.completed_at),
            workflow: check.name,
            source: "github",
            buildUrl: check.html_url
        };
    }

    // Handle push events (for tracking commits)
    if (eventType === "push") {
        return null; // Push events don't represent builds
    }

    return null; // Ignore other events
}

/**
 * Parse GitLab pipeline webhook
 */
export function parseGitlabWebhook(payload, headers) {
    if (payload.object_kind !== "pipeline") return null;

    const attrs = payload.object_attributes;

    return {
        repoName: payload.project?.path_with_namespace || "unknown",
        buildId: String(attrs.id),
        status: mapGitlabStatus(attrs.status),
        branch: attrs.ref,
        commitSha: attrs.sha,
        commitMessage: payload.commit?.message || "",
        author: payload.user?.username || "unknown",
        startTime: attrs.created_at,
        endTime: attrs.finished_at,
        duration: attrs.duration || 0,
        workflow: "Pipeline",
        source: "gitlab",
        buildUrl: `${payload.project?.web_url}/-/pipelines/${attrs.id}`
    };
}

/**
 * Map GitHub status to normalized status
 */
function mapGithubStatus(status) {
    const mapping = {
        success: "success",
        failure: "failure",
        cancelled: "cancelled",
        skipped: "cancelled",
        timed_out: "failure",
        action_required: "pending",
        in_progress: "pending",
        queued: "pending",
        neutral: "success",
        stale: "cancelled"
    };
    return mapping[status] || "pending";
}

/**
 * Map GitLab status to normalized status
 */
function mapGitlabStatus(status) {
    const mapping = {
        success: "success",
        failed: "failure",
        canceled: "cancelled",
        skipped: "cancelled",
        pending: "pending",
        running: "pending",
        created: "pending",
        manual: "pending"
    };
    return mapping[status] || "pending";
}

/**
 * Calculate duration between two timestamps in seconds
 */
function calculateDuration(start, end) {
    if (!start || !end) return 0;
    return Math.round((new Date(end) - new Date(start)) / 1000);
}

/**
 * Validate webhook signature from GitHub (optional security check)
 */
export function verifyGithubSignature(payload, signature, secret) {
    if (!signature || !secret) return false;

    const crypto = require("crypto");
    const hmac = crypto.createHmac("sha256", secret);
    const expectedSignature = "sha256=" + hmac.update(payload).digest("hex");

    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
}

/**
 * Validate webhook token from GitLab (optional security check)
 */
export function verifyGitlabToken(headers, expectedToken) {
    if (!expectedToken) return true;
    return headers["x-gitlab-token"] === expectedToken;
}
