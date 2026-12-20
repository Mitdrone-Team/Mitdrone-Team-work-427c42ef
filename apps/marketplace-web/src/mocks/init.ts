import { mockFetch } from '@mitdrone/mocks/fetch';
import { configureApiClient } from '@mitdrone/sdk';

import { env } from '@/lib/env';

if (typeof window !== 'undefined' && env.NEXT_PUBLIC_ENABLE_MOCKS === 'true') {
  configureApiClient({ fetch: mockFetch });
}
