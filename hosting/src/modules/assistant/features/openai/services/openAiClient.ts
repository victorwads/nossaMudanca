/** Explicit BYOK: only the key the user saved in the account, never a bundled or server secret. */
export async function openAiClient(apiKey: string) {
  const { default: OpenAI } = await import('openai');
  const client = new OpenAI({
    apiKey,
    dangerouslyAllowBrowser: true,
    baseURL: 'https://api.openai.com/v1',
    maxRetries: 0,
    logLevel: 'off',
    fetchOptions: { redirect: 'error', cache: 'no-store' },
  });
  return { OpenAI, client };
}
