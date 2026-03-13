/**
 * Centralized authenticated fetch utility
 * Handles 401 errors with automatic token refresh and retry
 */

export interface AuthFetchOptions extends RequestInit {
  skipAuthRetry?: boolean; // Skip automatic retry on 401
}

/**
 * Fetch with automatic authentication handling
 * - Adds Bearer token automatically
 * - Retries once with refreshed token on 401
 * - Redirects to login if refresh fails
 */
export async function authFetch(
  url: string,
  options: AuthFetchOptions = {},
): Promise<Response> {
  const { skipAuthRetry, ...fetchOptions } = options;

  // Get current access token
  const token = localStorage.getItem("accessToken");

  // Add authorization header
  const headers = new Headers(fetchOptions.headers);
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  // First attempt
  const response = await fetch(url, {
    ...fetchOptions,
    headers,
  });

  // If 401 and retry not skipped, try to refresh token
  if (response.status === 401 && !skipAuthRetry) {
    console.warn(`[authFetch] 401 error on ${url}, attempting token refresh...`);

    try {
      const refreshResponse = await fetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include", // Send HttpOnly cookie
      });

      if (refreshResponse.ok) {
        const refreshData = await refreshResponse.json();
        localStorage.setItem("accessToken", refreshData.accessToken);
        console.warn(`[authFetch] Token refreshed, retrying ${url}...`);

        // Retry with new token
        headers.set("Authorization", `Bearer ${refreshData.accessToken}`);
        const retryResponse = await fetch(url, {
          ...fetchOptions,
          headers,
        });

        return retryResponse;
      } else {
        // Refresh failed - redirect to login
        console.error("[authFetch] Token refresh failed, redirecting to login");
        localStorage.removeItem("accessToken");

        // Only redirect if in browser (not SSR)
        if (typeof window !== "undefined") {
          const currentPath = window.location.pathname;
          window.location.href = `/signin?redirect=${encodeURIComponent(
            currentPath,
          )}`;
        }

        return response; // Return original 401 response
      }
    } catch (refreshError) {
      console.error("[authFetch] Error during token refresh:", refreshError);
      localStorage.removeItem("accessToken");

      if (typeof window !== "undefined") {
        const currentPath = window.location.pathname;
        window.location.href = `/signin?redirect=${encodeURIComponent(
          currentPath,
        )}`;
      }

      return response;
    }
  }

  return response;
}

/**
 * Convenience wrapper for authFetch that returns JSON
 */
export async function authFetchJSON<T = any>(
  url: string,
  options: AuthFetchOptions = {},
): Promise<T> {
  const response = await authFetch(url, options);

  if (!response.ok) {
    const errorText = await response.text();
    let errorData;
    try {
      errorData = JSON.parse(errorText);
    } catch {
      errorData = { error: errorText };
    }
    throw new Error(
      errorData.error || `Request failed with status ${response.status}`,
    );
  }

  return response.json();
}
