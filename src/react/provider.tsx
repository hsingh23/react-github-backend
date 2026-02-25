import { createContext, useContext, ReactNode, useState } from 'react';
import { ClientConfig } from '../types';

interface GitHubContextValue {
    config: ClientConfig;
}

const GitHubContext = createContext<GitHubContextValue | null>(null);

export interface GitHubProviderProps {
    config: ClientConfig;
    children: ReactNode;
}

export function GitHubProvider({ config, children }: GitHubProviderProps) {
    // Ensure we don't accidentally mutate or re-reference unless prop changes
    const [value] = useState<GitHubContextValue>({ config });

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
