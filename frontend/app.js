// API URL - injected by SST or fallback for local development
const API_URL = window.API_URL || "https://your-api-id.execute-api.us-east-1.amazonaws.com";

// State
let allBuilds = [];
let currentFilter = "all";
let refreshInterval = null;

// ===== Initialization =====
async function init() {
    updateLastUpdated();
    setupEventListeners();

    await Promise.all([
        loadStats(),
        loadRepos()
    ]);

    // Auto-refresh every 30 seconds
    startAutoRefresh();
}

// ===== Event Listeners =====
function setupEventListeners() {
    // Refresh button
    document.getElementById("refresh-btn").addEventListener("click", async () => {
        await refreshData();
    });

    // Repository selector
    document.getElementById("repo-select").addEventListener("change", (e) => {
        const repo = e.target.value;
        if (repo) {
            loadBuilds(repo);
            showRepoAnalytics(repo);
        } else {
            hideRepoAnalytics();
            clearBuildsTable();
        }
    });

    // Filter buttons
    document.querySelectorAll(".filter-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            currentFilter = btn.dataset.filter;
            renderBuildsTable();
        });
    });
}

// ===== Data Loading =====
async function loadStats() {
    try {
        const res = await fetch(`${API_URL}/api/stats?days=7`);
        if (!res.ok) throw new Error("Failed to fetch stats");

        const data = await res.json();

        let total = 0, successes = 0, failures = 0;
        data.stats.forEach(s => {
            total += s.totalBuilds || 0;
            successes += s.successCount || 0;
            failures += s.failureCount || 0;
        });

        // Update stat cards
        animateNumber("total-builds", total);

        const successRate = total > 0 ? ((successes / total) * 100).toFixed(1) : 0;
        document.querySelector("#success-rate .number").textContent = successRate + "%";
        document.getElementById("success-progress").style.width = successRate + "%";

        animateNumber("failure-count", failures);
        const failureRate = total > 0 ? ((failures / total) * 100).toFixed(1) : 0;
        document.getElementById("failure-rate").textContent = failureRate + "% of builds";

    } catch (e) {
        console.error("Failed to load stats:", e);
        showError("Failed to load statistics");
    }
}

async function loadRepos() {
    try {
        const res = await fetch(`${API_URL}/api/repos`);
        if (!res.ok) throw new Error("Failed to fetch repos");

        const data = await res.json();

        const select = document.getElementById("repo-select");
        // Clear existing options except the first one
        while (select.options.length > 1) {
            select.remove(1);
        }

        data.repos.forEach(repo => {
            const option = document.createElement("option");
            option.value = repo;
            option.textContent = repo;
            select.appendChild(option);
        });

        document.getElementById("repo-count").textContent = `${data.repos.length} repos`;

    } catch (e) {
        console.error("Failed to load repos:", e);
    }
}

async function loadBuilds(repo) {
    if (!repo) return;

    try {
        const res = await fetch(`${API_URL}/api/builds?repo=${encodeURIComponent(repo)}&limit=50`);
        if (!res.ok) throw new Error("Failed to fetch builds");

        const data = await res.json();
        allBuilds = data.builds || [];

        // Update avg duration if analytics is available
        if (data.analytics) {
            document.querySelector("#avg-duration .number").textContent =
                data.analytics.avgDurationFormatted || "-";

            // Update repo analytics
            updateRepoAnalytics(data.analytics);
        }

        renderBuildsTable();

    } catch (e) {
        console.error("Failed to load builds:", e);
        showError("Failed to load builds");
    }
}

// ===== Rendering =====
function renderBuildsTable() {
    const tbody = document.getElementById("builds-tbody");

    // Filter builds
    const filteredBuilds = currentFilter === "all"
        ? allBuilds
        : allBuilds.filter(b => b.status === currentFilter);

    if (filteredBuilds.length === 0) {
        tbody.innerHTML = `
      <tr class="empty-state">
        <td colspan="8">
          <div class="empty-content">
            <span class="empty-icon">${currentFilter === "all" ? "📭" : "🔍"}</span>
            <p>${currentFilter === "all" ? "No builds found" : `No ${currentFilter} builds found`}</p>
          </div>
        </td>
      </tr>
    `;
        return;
    }

    tbody.innerHTML = filteredBuilds.map(build => `
    <tr>
      <td>
        <span class="status-badge status-${build.status}">
          ${getStatusIcon(build.status)} ${capitalizeFirst(build.status)}
        </span>
      </td>
      <td>${escapeHtml(build.repoName)}</td>
      <td><code>${escapeHtml(build.branch)}</code></td>
      <td>${escapeHtml(build.author)}</td>
      <td class="commit-cell" title="${escapeHtml(build.commitMessage)}">
        ${escapeHtml(truncate(build.commitMessage, 30))}
      </td>
      <td>${formatDuration(build.duration)}</td>
      <td>${formatTime(build.createdAt)}</td>
      <td>
        ${build.buildUrl ? `<a href="${escapeHtml(build.buildUrl)}" target="_blank" rel="noopener" class="action-link">View →</a>` : "-"}
      </td>
    </tr>
  `).join("");
}

function updateRepoAnalytics(analytics) {
    document.getElementById("repo-success-rate").textContent = analytics.successRate + "%";
    document.getElementById("repo-total-builds").textContent = analytics.totalBuilds;
    document.getElementById("repo-avg-duration").textContent = analytics.avgDurationFormatted || "-";

    const trendEl = document.getElementById("repo-trend");
    trendEl.textContent = analytics.trend === "improving" ? "↑" : analytics.trend === "declining" ? "↓" : "→";
    trendEl.className = "mini-stat-value trend " + analytics.trend;
}

function showRepoAnalytics(repo) {
    const section = document.getElementById("repo-analytics-section");
    section.classList.remove("hidden");
    document.getElementById("repo-analytics-title").textContent = `📈 ${repo} Analytics`;
}

function hideRepoAnalytics() {
    document.getElementById("repo-analytics-section").classList.add("hidden");
}

function clearBuildsTable() {
    allBuilds = [];
    document.getElementById("builds-tbody").innerHTML = `
    <tr class="empty-state">
      <td colspan="8">
        <div class="empty-content">
          <span class="empty-icon">📭</span>
          <p>Select a repository to view builds</p>
        </div>
      </td>
    </tr>
  `;
}

// ===== Utility Functions =====
function getStatusIcon(status) {
    const icons = {
        success: "✅",
        failure: "❌",
        pending: "⏳",
        cancelled: "⚪"
    };
    return icons[status] || "❓";
}

function formatDuration(seconds) {
    if (!seconds) return "-";
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins < 60) return `${mins}m ${secs}s`;
    const hours = Math.floor(mins / 60);
    const remainingMins = mins % 60;
    return `${hours}h ${remainingMins}m`;
}

function formatTime(iso) {
    if (!iso) return "-";
    const date = new Date(iso);
    const now = new Date();
    const diff = now - date;

    // Show relative time for recent builds
    if (diff < 60000) return "Just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;

    return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function animateNumber(elementId, target) {
    const el = document.querySelector(`#${elementId} .number`);
    const start = parseInt(el.textContent) || 0;
    const duration = 500;
    const startTime = performance.now();

    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
        const current = Math.round(start + (target - start) * eased);
        el.textContent = current;

        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }

    requestAnimationFrame(update);
}

function updateLastUpdated() {
    const el = document.getElementById("last-updated");
    el.textContent = "Last updated: " + new Date().toLocaleTimeString();
}

function capitalizeFirst(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function truncate(str, maxLength) {
    if (!str) return "";
    return str.length > maxLength ? str.substring(0, maxLength) + "..." : str;
}

function escapeHtml(str) {
    if (!str) return "";
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

function showError(message) {
    console.error(message);
    // Could show a toast notification here
}

// ===== Auto Refresh =====
function startAutoRefresh() {
    if (refreshInterval) clearInterval(refreshInterval);
    refreshInterval = setInterval(async () => {
        await refreshData();
    }, 30000); // 30 seconds
}

async function refreshData() {
    updateLastUpdated();
    await loadStats();

    const repo = document.getElementById("repo-select").value;
    if (repo) {
        await loadBuilds(repo);
    }
}

// ===== Initialize =====
document.addEventListener("DOMContentLoaded", init);
