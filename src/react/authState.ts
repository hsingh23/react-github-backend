import { useState, useEffect, useCallback, useMemo } from 'react';
import {
    getStoredToken,
    getStoredUser,
    loginWithGitHub,
    storeUser,
    clearToken,
    clearUser
} from '../core/auth';
import { getUser } from '../core/client';
import { ClientConfig, GitHubUser } from '../types';

/** Lives in GitHubProvider, so that every hook sees the same login. */
export function useAuthState(config: ClientConfig) {
    const [user, setUser] = useState<GitHubUser | null>(getStoredUser());
    const [token, setToken] = useState<string | null>(getStoredToken());
    const [isLoading, setIsLoading] = useState(!!getStoredToken());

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

    return useMemo(
        () => ({ user, token, isLoading, login, logout }),
        [user, token, isLoading, login, logout]
    );
}
