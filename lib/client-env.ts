/**
 * Client-side environment utilities
 * Safe way to access environment information in client components
 */

/**
 * Check if the app is running in development mode
 * Safe for use in client components
 */
export function isDevelopment(): boolean {
  // In client components, check hostname
  if (typeof window !== 'undefined') {
    return window.location.hostname === 'localhost' || 
           window.location.hostname === '127.0.0.1' ||
           window.location.hostname.includes('localhost:');
  }
  
  // Fallback for SSR or server components
  return process.env.NODE_ENV === 'development';
}

/**
 * Check if the app is running in production mode
 * Safe for use in client components
 */
export function isProduction(): boolean {
  return !isDevelopment();
}

/**
 * Get the current environment name
 * Safe for use in client components
 */
export function getEnvironment(): 'development' | 'production' | 'test' {
  if (typeof window !== 'undefined') {
    return isDevelopment() ? 'development' : 'production';
  }
  
  return (process.env.NODE_ENV || 'development') as 'development' | 'production' | 'test';
}
