import { connection } from 'next/server';
import { getApiStatus, type ApiStatus } from '@/lib/api-status';

const STATUS_LABEL: Record<ApiStatus, { text: string; dot: string }> = {
  online: { text: 'API online', dot: 'bg-aurora' },
  degraded: { text: 'API up, database unreachable', dot: 'bg-ember' },
  offline: { text: 'API offline', dot: 'bg-dim' },
};

export default async function Home() {
  await connection(); // render per request: the status is live
  const status = STATUS_LABEL[await getApiStatus()];

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--color-nebula)_0%,transparent_70%)]"
      />
      <p className="relative text-sm tracking-[0.3em] text-dim uppercase">Mind Palace</p>
      <h1 className="relative mt-4 text-5xl font-light tracking-tight sm:text-7xl">
        Your mind, <span className="text-synapse">made visible.</span>
      </h1>
      <p className="relative mt-6 max-w-xl text-lg text-dim">
        Capture what you learn, connect it, explore it as a living map, and ask questions grounded
        in what you saved.
      </p>
      <p className="relative mt-12 inline-flex items-center gap-2 text-sm text-dim" role="status">
        <span className={`size-2 rounded-full ${status.dot}`} aria-hidden />
        {status.text}
      </p>
    </main>
  );
}
