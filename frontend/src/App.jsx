import { useEffect, useMemo, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const statusStyles = {
  Pending: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  Deploying: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  Completed: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  Failed: "bg-rose-500/20 text-rose-300 border-rose-500/40"
};

const terminalStates = new Set(["Completed", "Failed"]);

function formatDate(value) {
  return new Date(value).toLocaleString();
}

async function postDeployment(payload) {
  const response = await fetch(`${API_BASE_URL}/api/deploy`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Failed to create deployment");
  }

  return data;
}

async function getDeploymentStatus(deploymentId) {
  const response = await fetch(`${API_BASE_URL}/api/status/${deploymentId}`);
  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Failed to fetch deployment status");
  }

  return data.deployment;
}

export default function App() {
  const [form, setForm] = useState({
    clientName: "",
    image: "nginx:latest",
    domain: ""
  });
  const [deployments, setDeployments] = useState([]);
  const [activePollingIds, setActivePollingIds] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (activePollingIds.length === 0) {
      return undefined;
    }

    const intervalId = window.setInterval(async () => {
      const updates = await Promise.allSettled(
        activePollingIds.map((id) => getDeploymentStatus(id))
      );

      const successfulUpdates = updates
        .filter((item) => item.status === "fulfilled")
        .map((item) => item.value);

      if (successfulUpdates.length > 0) {
        setDeployments((current) => {
          const merged = [...current];
          successfulUpdates.forEach((update) => {
            const index = merged.findIndex((item) => item._id === update._id);
            if (index === -1) {
              merged.unshift(update);
            } else {
              merged[index] = update;
            }
          });
          return merged;
        });
      }

      setActivePollingIds((currentIds) =>
        currentIds.filter((id) => {
          const found = successfulUpdates.find((item) => item._id === id);
          if (!found) {
            return true;
          }
          return !terminalStates.has(found.status);
        })
      );
    }, 3000);

    return () => window.clearInterval(intervalId);
  }, [activePollingIds]);

  const sortedDeployments = useMemo(
    () =>
      [...deployments].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [deployments]
  );

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const createResult = await postDeployment(form);
      const deployment = await getDeploymentStatus(createResult.deploymentId);

      setDeployments((current) => [deployment, ...current]);

      if (!terminalStates.has(deployment.status)) {
        setActivePollingIds((current) =>
          current.includes(deployment._id) ? current : [...current, deployment._id]
        );
      }

      setForm({
        clientName: "",
        image: "nginx:latest",
        domain: ""
      });
    } catch (error) {
      setErrorMessage(error.message || "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8 animate-fade-up">
        <p className="mb-2 inline-block rounded-full border border-teal-300/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-teal-200">
          DevOps Interview Demo
        </p>
        <h1 className="font-heading text-3xl font-semibold text-slate-100 sm:text-4xl">
          Mini Hosting Control Panel
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
          Submit a Docker image deployment request, queue it with BullMQ, and track live status
          updates as the worker deploys to EC2 and invokes Lambda.
        </p>
      </header>

      <section className="mb-8 animate-fade-up rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5 shadow-2xl backdrop-blur sm:p-6">
        <h2 className="font-heading text-xl font-semibold text-slate-100">New Deployment</h2>
        <form className="mt-5 grid gap-4 sm:grid-cols-3" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-2 text-sm text-slate-300">
            Client Name
            <input
              required
              value={form.clientName}
              onChange={(event) =>
                setForm((current) => ({ ...current, clientName: event.target.value }))
              }
              className="rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-slate-100 outline-none transition focus:border-teal-400"
              placeholder="Client A"
            />
          </label>

          <label className="flex flex-col gap-2 text-sm text-slate-300">
            Docker Image
            <input
              required
              value={form.image}
              onChange={(event) =>
                setForm((current) => ({ ...current, image: event.target.value }))
              }
              className="rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-slate-100 outline-none transition focus:border-teal-400"
              placeholder="nginx:latest"
            />
          </label>

          <label className="flex flex-col gap-2 text-sm text-slate-300">
            Domain/Subdomain
            <input
              required
              value={form.domain}
              onChange={(event) =>
                setForm((current) => ({ ...current, domain: event.target.value }))
              }
              className="rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-slate-100 outline-none transition focus:border-teal-400"
              placeholder="clienta.local"
            />
          </label>

          <div className="sm:col-span-3 flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center rounded-xl bg-teal-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? "Deploying..." : "Deploy"}
            </button>
            {isSubmitting && (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-teal-400 border-t-transparent" />
            )}
            {errorMessage && <p className="text-sm text-rose-300">{errorMessage}</p>}
          </div>
        </form>
      </section>

      <section className="animate-fade-up rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5 shadow-2xl backdrop-blur sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-heading text-xl font-semibold text-slate-100">Deployment Status</h2>
          <p className="text-xs text-slate-400">Polling every 3 seconds</p>
        </div>

        {sortedDeployments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-400">
            No deployments yet. Submit your first deployment above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="text-slate-400">
                  <th className="px-3 py-3 font-medium">Client</th>
                  <th className="px-3 py-3 font-medium">Image</th>
                  <th className="px-3 py-3 font-medium">Domain</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">URL</th>
                  <th className="px-3 py-3 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                {sortedDeployments.map((deployment) => (
                  <tr
                    key={deployment._id}
                    className="border-t border-slate-800 text-slate-200 transition hover:bg-slate-800/40"
                  >
                    <td className="px-3 py-3">{deployment.clientName}</td>
                    <td className="px-3 py-3">{deployment.image}</td>
                    <td className="px-3 py-3">{deployment.domain}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyles[deployment.status] || "bg-slate-500/20 text-slate-200 border-slate-500/40"}`}
                      >
                        {deployment.status}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {deployment.deploymentUrl ? (
                        <a
                          className="text-teal-300 underline decoration-teal-500/60 underline-offset-2"
                          href={deployment.deploymentUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {deployment.deploymentUrl}
                        </a>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-slate-400">{formatDate(deployment.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
