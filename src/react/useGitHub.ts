import { useCallback } from 'react';
import { useGitHubContext } from './provider';
import { getFileContent, batchCommit } from '../core/client';
import { useAuth } from './useAuth';
import { CommitFile } from '../types';
import { getCdnUrl, getLocalUrl } from '../core/utils';

export function useGitHub() {
    const { config } = useGitHubContext();
    const { token, user } = useAuth();

    const readFile = useCallback(
        (path: string) => {
            if (!token) return Promise.reject(new Error("No active GitHub token"));
            return getFileContent(config, token, path);
        },
        [config, token]
    );

    const commitFiles = useCallback(
        (files: CommitFile[], message: string, onProgress?: (msg: string) => void) => {
            if (!token) return Promise.reject(new Error("No active GitHub token"));
            return batchCommit(config, token, files, message, onProgress);
        },
        [config, token]
    );

    const resolveUrl = useCallback((repoPath: string, cacheBuster?: string) => {
        return getCdnUrl(config, repoPath, cacheBuster);
    }, [config]);

    const resolveLocal = useCallback((repoPath: string) => {
        return getLocalUrl(repoPath);
    }, []);

    return {
        isReady: !!token && !!user,
        readFile,
        commitFiles,
        resolveUrl,
        resolveLocal
    };
}
