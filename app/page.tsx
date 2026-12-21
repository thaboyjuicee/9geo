type Health = {
  status?: string;
  database?: string;
};

export const instant = false;

async function getBackendHealth(): Promise<Health | null> {
  try {
    const apiUrl = process.env.API_URL ?? "http://localhost:8080";
    const response = await fetch(`${apiUrl}/healthz`, {
      cache: "no-store",
    });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as Health;
  } catch {
    return null;
  }
}

export default async function Home() {
  const health = await getBackendHealth();

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">
        9geo
      </p>
      <h1 className="text-4xl font-semibold tracking-tight text-zinc-950">
        Geography, one pin at a time.
      </h1>
      <p className="mt-4 max-w-xl text-lg leading-8 text-zinc-600">
        Phase 1 foundation: Next.js frontend and Go API scaffold.
      </p>
      <section className="mt-10 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-zinc-900">Backend status</h2>
        {health ? (
          <dl className="mt-4 grid gap-2 text-sm text-zinc-600 sm:grid-cols-2">
            <div>
              <dt className="font-medium text-zinc-900">API</dt>
              <dd>{health.status}</dd>
            </div>
            <div>
              <dt className="font-medium text-zinc-900">Database</dt>
              <dd>{health.database}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-4 text-sm text-zinc-600">
            Unavailable. Start PostgreSQL and the Go API.
          </p>
        )}
      </section>
    </main>
  );
}
