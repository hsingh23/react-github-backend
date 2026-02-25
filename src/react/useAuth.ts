import { useState, useEffect, useCallback } from 'react';
import {
    getStoredToken,
    getStoredUser,
    loginWithGitHub,
    storeUser,
    clearToken,
    clearUser
} from '../core/auth';
import { getUser } from '../core/client';
import { GitHubUser } from '../types';
import { useGitHubContext } from './provider';

export function useAuth() {
    const { config } = useGitHubContext();

    const [user, setUser] = useState<GitHubUser | null>(getStoredUser());
    const [token, setToken] = useState<string | null>(getStoredToken());
    const [isLoading, setIsLoading] = useState(!getStoredToken());

    useEffect(() => {
        const stored = getStoredToken();
        if (stored) {
            getUser(stored)
                .then((u) => {
                    setToken(stored);
                    setUser(u);
                    storeUser(u);
                })
                .catch((e: Error) => {
                    if (e.message.includes("401")) {
                        clearToken();
                        clearUser();
                        setToken(null);
                        setUser(null);
                    }
                    console.error("Auth validation failed", e);
                })
                .finally(() => setIsLoading(false));
        } else {
            queueMicrotask(() => setIsLoading(false));
        }
    }, []);

    const login = useCallback(async () => {
        const { token: t } = await loginWithGitHub(config);
        const u = await getUser(t);
        setToken(t);
        setUser(u);
        storeUser(u);
    }, [config]);

    const logout = useCallback(() => {
        clearToken();
        clearUser();
        setToken(null);
        setUser(null);
    }, []);

    return { user, token, isLoading, login, logout };
}
