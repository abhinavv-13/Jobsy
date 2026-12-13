import { IconExternalLink, IconShield } from "./Icons.jsx";

export default function ProxyPanel({ proxyReport, egressMode, proxyConfigured }) {
  if (egressMode !== "proxy" && !proxyReport?.totalRotations) {
    return null;
  }

  const report = proxyReport ?? {
    mode: egressMode,
    totalRotations: 0,
    rotations: [],
    summary: null,
  };

  const summary = report.summary;
  const rotations = report.rotations ?? [];

  const statusLabel =
    egressMode === "proxy"
      ? proxyConfigured
        ? "Proxy active"
        : "Credentials missing"
      : "Local (no proxy)";

  const statusTone =
    egressMode === "proxy"
      ? proxyConfigured
        ? "semantic-success"
        : "semantic-warn"
      : "semantic-neutral";

  return (
    <section className="surface-card proxy-card">
      <div className="proxy-card-head">
        <div className="proxy-title-group">
          <IconShield size={16} />
          <h2>Proxy Routing · NodeMaven</h2>
        </div>
        <span className={`status-pill ${statusTone}`}>
          {egressMode === "proxy" && proxyConfigured && <span className="status-dot live" />}
          {statusLabel}
        </span>
      </div>

      {!proxyConfigured && egressMode === "proxy" && (
        <div className="inline-alert semantic-warn">
          <span>
            Add <code className="mono">.env</code> key <code className="mono">NODEMAVEN_API_KEY</code> (Profile → API key) and restart the API server to route Puppeteer via NodeMaven.
          </span>
        </div>
      )}

      {summary?.credentialSource && (
        <p className="proxy-hint">
          Credentials via{" "}
          <strong>
            {summary.credentialSource === "api" ? "API key → /users/me" : "env (Proxy Setup)"}
          </strong>
          {report.accountEmail && ` · ${report.accountEmail}`}
        </p>
      )}

      {summary && (
        <div className="proxy-summary-grid">
          <div className="proxy-stat">
            <span>Rotations</span>
            <strong className="mono">{summary.rotationsUsed ?? report.totalRotations ?? 0}</strong>
          </div>
          <div className="proxy-stat">
            <span>Unique egress IPs</span>
            <strong className="mono">{summary.uniqueEgressIps ?? 0}</strong>
          </div>
          <div className="proxy-stat">
            <span>Geo target</span>
            <strong className="mono">
              {summary.locationLabel ?? summary.countriesTargeted?.join(", ") ?? "—"}
            </strong>
          </div>
          <div className="proxy-stat">
            <span>IP checks</span>
            <strong>{summary.allIpChecksOk ? "All OK" : "Some failed"}</strong>
          </div>
          {summary.avgIpCheckMs != null && (
            <div className="proxy-stat">
              <span>Avg IP check</span>
              <strong className="mono">{summary.avgIpCheckMs} ms</strong>
            </div>
          )}
          {report.host && (
            <div className="proxy-stat">
              <span>Gateway</span>
              <strong className="mono">
                {report.host}:{report.port}
              </strong>
            </div>
          )}
        </div>
      )}

      {rotations.length > 0 && (
        <>
          <h3 className="proxy-subhead">Rotations ({rotations.length})</h3>
          <div className="proxy-rotations">
            {rotations.map((r) => {
              const failed =
                r.status === "error" ||
                r.status === "blocked" ||
                r.status === "ip-check-failed";
              return (
                <details
                  key={`${r.index}-${r.site}`}
                  className="proxy-rotation"
                  open={rotations.length <= 2}
                >
                  <summary>
                    <span className="mono">#{r.index}</span>
                    <span className={`source-badge ${r.site}`}>{r.site}</span>
                    {r.egressIp ? (
                      <span className="mono">{r.egressIp}</span>
                    ) : (
                      <span className="text-muted">IP pending</span>
                    )}
                    <span
                      className={`status-pill compact ${failed ? "semantic-error" : "semantic-success"}`}
                    >
                      {r.status}
                    </span>
                  </summary>
                  <dl className="proxy-dl">
                    <dt>Session ID</dt>
                    <dd className="mono">{r.sessionId ?? "—"}</dd>
                    <dt>Username (masked)</dt>
                    <dd className="mono">{r.usernameMasked ?? "—"}</dd>
                    <dt>Country target</dt>
                    <dd>
                      {r.countryLabel} ({r.country})
                    </dd>
                    <dt>Gateway</dt>
                    <dd className="mono">
                      {r.protocol ?? report.protocol}://{r.proxyServer ?? `${report.host}:${report.port}`}
                    </dd>
                    <dt>Filter</dt>
                    <dd>{r.filter ?? report.filter ?? "—"}</dd>
                    <dt>Egress</dt>
                    <dd>
                      {r.egressIp ? (
                        <>
                          <span className="mono">{r.egressIp}</span>
                          {r.egressCity && ` · ${r.egressCity}`}
                          {r.egressRegion && `, ${r.egressRegion}`}
                          {r.egressCountry && ` (${r.egressCountry})`}
                          {r.egressOrg && <span className="proxy-org">{r.egressOrg}</span>}
                        </>
                      ) : (
                        "—"
                      )}
                    </dd>
                    <dt>IP check</dt>
                    <dd>
                      {r.ipCheckOk ? "OK" : r.ipCheckError ?? "Failed"}{" "}
                      {r.ipCheckMs != null && (
                        <span className="text-muted mono">({r.ipCheckMs} ms)</span>
                      )}
                    </dd>
                    <dt>Jobs scraped</dt>
                    <dd className="mono">{r.scrapeJobs ?? 0}</dd>
                    <dt>Started</dt>
                    <dd className="mono">{r.startedAt ?? "—"}</dd>
                    <dt>Ended</dt>
                    <dd className="mono">{r.endedAt ?? "—"}</dd>
                  </dl>
                </details>
              );
            })}
          </div>
        </>
      )}

      {summary && (
        <div className="proxy-docs">
          <span>Reference:</span>
          <a href={summary.integrationGuide} target="_blank" rel="noreferrer">
            Puppeteer setup <IconExternalLink size={12} />
          </a>
          <a href={summary.documentation} target="_blank" rel="noreferrer">
            API (Swagger) <IconExternalLink size={12} />
          </a>
          <a href={summary.helpArticle} target="_blank" rel="noreferrer">
            Proxy string guide <IconExternalLink size={12} />
          </a>
        </div>
      )}
    </section>
  );
}
