export type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
export type Route = { method: Method; path: string; tag: string; summary: string; public?: boolean; body?: boolean; description?: string };

