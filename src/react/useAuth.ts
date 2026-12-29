import { useGitHubContext } from './provider';

export function useAuth() {
    return useGitHubContext().auth;
}
