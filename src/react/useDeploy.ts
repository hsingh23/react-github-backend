import { useState, useCallback, useRef } from 'react';
import { useGitHubContext } from './provider';
import { useAuth } from './useAuth';
import { getLatestCommitStatus } from '../core/netlify';

export type DeployState = 'IDLE' | 'WAITING_FOR_TRIGGER' | 'BUILDING' | 'READY' | 'ERROR';

export function useDeploy() {
    const { config } = useGitHubContext();
    const { token } = useAuth();

    const [deployState, setDeployState] = useState<DeployState>('IDLE');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const startTracking = useCallback(() => {
        if (!token) return;

        setDeployState('WAITING_FOR_TRIGGER');
        setErrorMessage(null);

        if (intervalRef.current) clearInterval(intervalRef.current);

        let attempts = 0;
        const MAX_ATTEMPTS = 60; // Max 60 seconds (1 poll/sec) before timeout

        intervalRef.current = setInterval(async () => {
            try {
                attempts++;
                if (attempts > MAX_ATTEMPTS) {
                    clearInterval(intervalRef.current!);
                    intervalRef.current = null;
                    setDeployState('ERROR');
                    setErrorMessage('Deployment tracking timed out.');
                    return;
                }

                const result = await getLatestCommitStatus(config, token);

                // Netlify reports status contexts on commits. 
                // Before Netlify picks it up, the state might just be 'pending' from other checks
                // or there might be no statuses yet.

                // Let's assume ANY "pending" status means it's building.
                if (result.state === 'pending') {
                    setDeployState('BUILDING');
                } else if (result.state === 'success') {
                    clearInterval(intervalRef.current!);
                    intervalRef.current = null;
                    setDeployState('READY');
                } else if (result.state === 'failure' || result.state === 'error') {
                    clearInterval(intervalRef.current!);
                    intervalRef.current = null;
                    setDeployState('ERROR');
                    setErrorMessage('Deployment failed on server.');
                }

            } catch (err: unknown) {
                console.warn("Deploy track poll failed", err);
            }
        }, 1500); // Check every 1.5 seconds

    }, [config, token]);

    const resetTracking = useCallback(() => {
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = null;
        setDeployState('IDLE');
        setErrorMessage(null);
    }, []);

    return {
        deployState,
        errorMessage,
        startTracking,
        resetTracking
    };
}
