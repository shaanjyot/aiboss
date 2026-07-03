import { APP_NAME } from "@aiboss/shared";

const metrics = [
  { label: "Cash Position", value: "₹4.2L", change: "+12%" },
  { label: "Receivables", value: "₹8.1L", change: "-3%" },
  { label: "Payables", value: "₹3.6L", change: "+5%" },
  { label: "Inventory Value", value: "₹12.4L", change: "0%" },
];

const insights = [
  {
    title: "Transport cost increased",
    detail: "₹52,000 higher than last month across 14 purchase entries.",
    severity: "warning" as const,
  },
  {
    title: "Dead inventory detected",
    detail: "₹1,80,000 in stock with no movement for 90+ days.",
    severity: "critical" as const,
  },
  {
    title: "Vendor price trend",
    detail: "Star Cement prices up 5% over the last quarter.",
    severity: "info" as const,
  },
];

export default function DashboardPage() {
  return (
    <div className="min-h-[100dvh] bg-background">
      <header className="border-b border-border px-8 py-5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{APP_NAME} Admin</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Ramesh Traders · Cement Dealer</p>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="px-3 py-1 rounded-full bg-primary/10 text-primary font-medium">
              Growth Plan
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-8 py-10">
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
          {metrics.map((m) => (
            <div key={m.label} className="rounded-2xl border border-border bg-card p-6">
              <p className="text-sm text-muted-foreground">{m.label}</p>
              <p className="text-2xl font-semibold tracking-tight mt-1 font-mono">{m.value}</p>
              <p className="text-xs text-muted-foreground mt-2">{m.change} vs last month</p>
            </div>
          ))}
        </section>

        <section className="grid md:grid-cols-5 gap-8">
          <div className="md:col-span-3">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-4">
              AI Insights
            </h2>
            <div className="space-y-3">
              {insights.map((insight) => (
                <div
                  key={insight.title}
                  className="rounded-2xl border border-border bg-card p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium">{insight.title}</p>
                      <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                        {insight.detail}
                      </p>
                    </div>
                    <span
                      className={`text-xs px-2 py-1 rounded-md shrink-0 ${
                        insight.severity === "critical"
                          ? "bg-red-50 text-red-700"
                          : insight.severity === "warning"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {insight.severity}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="md:col-span-2">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-4">
              Business Health
            </h2>
            <div className="rounded-2xl border border-border bg-card p-6">
              <div className="flex items-end gap-2">
                <span className="text-5xl font-semibold tracking-tighter font-mono">74</span>
                <span className="text-muted-foreground text-sm mb-2">/ 100</span>
              </div>
              <p className="text-sm text-muted-foreground mt-3 leading-relaxed">
                Healthy cash position with moderate receivables risk. Review dead inventory this week.
              </p>
            </div>

            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-4 mt-8">
              Agent Status
            </h2>
            <div className="rounded-2xl border border-border bg-card divide-y divide-border">
              {["Transaction", "Inventory", "AI CFO", "WhatsApp"].map((agent) => (
                <div key={agent} className="px-5 py-3 flex items-center justify-between text-sm">
                  <span>{agent} Agent</span>
                  <span className="text-primary text-xs font-medium">Active</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
