import { createContext, useContext, ReactNode, useMemo, useState } from 'react';
import { ClientConfig } from '../types';
import { useAuthState } from './authState';

interface GitHubContextValue {
    config: ClientConfig;
    auth: ReturnType<typeof useAuthState>;
}

const GitHubContext = createContext<GitHubContextValue | null>(null);

export interface GitHubProviderProps {
    config: ClientConfig;
    children: ReactNode;
}

export function GitHubProvider({ config: initialConfig, children }: GitHubProviderProps) {
    // Ensure we don't accidentally mutate or re-reference unless prop changes
    const [config] = useState(initialConfig);
    const auth = useAuthState(config);
    const value = useMemo(() => ({ config, auth }), [config, auth]);

    return (
        <GitHubContext.Provider value={value}>
            {children}
        </GitHubContext.Provider>
    );
}

export function useGitHubContext() {
    const ctx = useContext(GitHubContext);
    if (!ctx) {
        throw new Error('useGitHubContext must be used within a GitHubProvider');
    }
    return ctx;
}
