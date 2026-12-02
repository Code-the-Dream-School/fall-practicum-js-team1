// The fake data only works while developing. A production build can never turn it on.
export const USE_MOCKS: boolean =
  import.meta.env.DEV &&
  import.meta.env['VITE_USE_MOCKED_API_CALLS'] === 'true';
