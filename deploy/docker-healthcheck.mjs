// Check the API through the web proxy too, so a static SPA cannot mask an outage.
const port = process.env.PORT || '3000';
try {
  const response = await fetch(`http://127.0.0.1:${port}/api/v1/health/ready`, {
    signal: AbortSignal.timeout(4000),
  });
  const body = await response.json();
  if (!response.ok || body.data?.status !== 'ready') process.exit(1);
} catch {
  process.exit(1);
}

