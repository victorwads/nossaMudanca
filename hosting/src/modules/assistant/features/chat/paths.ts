export const chatPaths = {
  home: '/assistant',
  conversation: (id: string) => `/assistant/${encodeURIComponent(id)}`,
};
