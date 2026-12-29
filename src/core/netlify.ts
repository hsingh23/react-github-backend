import { ClientConfig } from '../types';

/**
 * Checks the latest GitHub commit status to see if Netlify has picked up 
 * the deployment and if it has finished building.
 *
 * Statuses return states like "pending", "success", "failure", "error"
 */
export async function getLatestCommitStatus(
    config: ClientConfig,
    token: string
) {
    const API = "https://api.github.com";
    const h = {
        Authorization: `token ${token}`,
        Accept: "application/vnd.github.v3+json",
    };

    const baseUrl = `${API}/repos/${config.repoOwner}/${config.repoName}`;

    // GitHub lets browsers reuse both responses for 60s, which would report the previous commit's
    // deploy as this one's.
    // 1. Get the latest commit SHA for the target branch
    const refRes = await fetch(`${baseUrl}/git/refs/heads/${config.branch}`, { headers: h, cache: "no-store" });
    if (!refRes.ok) throw new Error("Failed to fetch branch ref");
    const refData = await refRes.json();
    const latestCommitSha = refData.object.sha;

    // 2. Poll the statuses endpoint for that commit
    const statusRes = await fetch(`${baseUrl}/commits/${latestCommitSha}/status`, { headers: h, cache: "no-store" });
    if (!statusRes.ok) throw new Error("Failed to fetch commit statuses");
    const statusData = await statusRes.json();

    // state can be: 'pending' (building), 'success' (deployed), 'failure' or 'error'
    return {
        state: statusData.state,
        statuses: statusData.statuses      // Array of detailed contextual statuses (e.g. Netlify)
    };
}
