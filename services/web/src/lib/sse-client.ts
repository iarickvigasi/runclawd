'use client';

/**
 * SSE client using fetch + ReadableStream.
 * Native EventSource cannot set Authorization headers,
 * so we use fetch with a stream reader instead.
 */
export async function* streamSSE<T>(
  url: string,
  token: string,
): AsyncGenerator<T> {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'text/event-stream',
    },
  });

  if (!response.ok || !response.body) {
    throw new Error(`SSE connection failed: ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = line.slice(6);
        if (data) {
          yield JSON.parse(data) as T;
        }
      }
    }
  }
}
