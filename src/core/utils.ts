import { ClientConfig } from '../types';

export function getCdnUrl(config: ClientConfig, path: string, cacheBuster?: string): string {
    const base = `https://cdn.jsdelivr.net/gh/${config.repoOwner}/${config.repoName}@${config.branch}/${path}`;
    return cacheBuster ? `${base}?v=${encodeURIComponent(cacheBuster)}` : base;
}

export function getLocalUrl(repoPath: string): string {
    return "/" + repoPath.replace(/^public\//, "");
}
