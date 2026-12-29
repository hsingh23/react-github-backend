import { ClientConfig } from '../types';

/** Percent-encodes each path segment, so names with `#`, `?` or `%` survive in a URL. */
export function encodePath(path: string): string {
    return path.split('/').map(encodeURIComponent).join('/');
}

export function getCdnUrl(config: ClientConfig, path: string, cacheBuster?: string): string {
    const base = `https://cdn.jsdelivr.net/gh/${config.repoOwner}/${config.repoName}@${config.branch}/${encodePath(path)}`;
    return cacheBuster ? `${base}?v=${encodeURIComponent(cacheBuster)}` : base;
}

export function getLocalUrl(repoPath: string): string {
    return "/" + repoPath.replace(/^public\//, "");
}
