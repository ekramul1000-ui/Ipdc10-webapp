import { QueryClient } from '@tanstack/react-query';


export const queryClientInstance = new QueryClient({
	defaultOptions: {
		queries: {
			refetchOnWindowFocus: false,
			staleTime: 30000, // cache lookups/lists so revisiting a page is instant
			retry: 1,
		},
	},
});