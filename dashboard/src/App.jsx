import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import SearchableSelect from "./components/SearchableSelect.jsx";
import ProxyPanel from "./components/ProxyPanel.jsx";
import jobsyLogo from "./assets/jobsy-logo.jpg";
import {
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconArrowUpDown,
  IconBuilding,
  IconCheck,
  IconChevronDown,
  IconClock,
  IconCopy,
  IconDownload,
  IconExternalLink,
  IconFlask,
  IconHistory,
  IconLayoutGrid,
  IconLink,
  IconMapPin,
  IconMenu,
  IconPlay,
  IconRefresh,
  IconRotateCcw,
  IconSearch,
  IconSquare,
  IconTable,
  IconTerminal,
  IconTrash,
  IconX,
} from "./components/Icons.jsx";
import {
  POSTED_OPTIONS,
  WORK_OPTIONS,
  SORT_OPTIONS,
  LINKEDIN_EXP_OPTIONS,
  INDEED_EXP_OPTIONS,
  INDEED_JOB_TYPE_OPTIONS,
  buildFilterParams,
  fetchBuiltUrls,
} from "./lib/filters.js";

gsap.registerPlugin(useGSAP);

const MAX_JOBS = 1000;

const INITIAL_DEFAULTS = {
  keywords: "software engineer",
  location: "United States",
  separateLocations: false,
  linkedinLocation: "United States",
  indeedLocation: "Remote",
  postedWithin: "24h",
  customHours: 24,
  sort: "date",
  linkedinWorkType: "any",
  indeedWorkType: "remote",
  linkedinExperience: "any",
  indeedExperience: "entry",
  indeedJobType: "any",
  quantity: 50,
};

function formatTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatDuration(totalSec) {
  const s = Math.max(0, Math.floor(totalSec || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function csvCell(val) {
  const str = val == null ? "" : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function ChipGroup({ label, options, value, onChange, disabled, segmented = false }) {
  return (
    <div className="field-group">
      {label && <span className="field-label">{label}</span>}
      <div className={segmented ? "segmented-control full" : "pill-grid"}>
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={
              segmented
                ? `seg-btn ${value === opt.id ? "active" : ""}`
                : `filter-pill ${value === opt.id ? "active" : ""}`
            }
            disabled={disabled}
            onClick={() => onChange(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [defaultsSnapshot, setDefaultsSnapshot] = useState(INITIAL_DEFAULTS);
  const [linkedinOn, setLinkedinOn] = useState(true);
  const [indeedOn, setIndeedOn] = useState(true);
  const [keywords, setKeywords] = useState(INITIAL_DEFAULTS.keywords);
  const [location, setLocation] = useState(INITIAL_DEFAULTS.location);
  const [separateLocations, setSeparateLocations] = useState(
    INITIAL_DEFAULTS.separateLocations
  );
  const [linkedinLocation, setLinkedinLocation] = useState(
    INITIAL_DEFAULTS.linkedinLocation
  );
  const [indeedLocation, setIndeedLocation] = useState(
    INITIAL_DEFAULTS.indeedLocation
  );
  const [postedWithin, setPostedWithin] = useState(INITIAL_DEFAULTS.postedWithin);
  const [customHours, setCustomHours] = useState(INITIAL_DEFAULTS.customHours);
  const [sort, setSort] = useState(INITIAL_DEFAULTS.sort);
  const [linkedinWorkType, setLinkedinWorkType] = useState(
    INITIAL_DEFAULTS.linkedinWorkType
  );
  const [indeedWorkType, setIndeedWorkType] = useState(
    INITIAL_DEFAULTS.indeedWorkType
  );
  const [linkedinExperience, setLinkedinExperience] = useState(
    INITIAL_DEFAULTS.linkedinExperience
  );
  const [indeedExperience, setIndeedExperience] = useState(
    INITIAL_DEFAULTS.indeedExperience
  );
  const [indeedJobType, setIndeedJobType] = useState(
    INITIAL_DEFAULTS.indeedJobType
  );
  const [quantity, setQuantity] = useState(INITIAL_DEFAULTS.quantity);
  const [headless, setHeadless] = useState(true);
  const [useCustomUrls, setUseCustomUrls] = useState(false);
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [indeedUrl, setIndeedUrl] = useState("");
  const [builtUrls, setBuiltUrls] = useState({ linkedin: "", indeed: "" });

  const [viewMode, setViewMode] = useState("cards");
  const [jobFilter, setJobFilter] = useState("");
  const [selectedJobKey, setSelectedJobKey] = useState(null);
  const [tableSort, setTableSort] = useState({ key: "id", dir: "asc" });
  const [sortAnnouncement, setSortAnnouncement] = useState("");

  const [researchMode, setResearchMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [logFilter, setLogFilter] = useState("all");
  const [copiedLogs, setCopiedLogs] = useState(false);

  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("Configure search and extract");
  const [current, setCurrent] = useState(0);
  const [total, setTotal] = useState(0);
  const [activeSite, setActiveSite] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [logs, setLogs] = useState([]);
  const [screenshots, setScreenshots] = useState({});
  const [historyRuns, setHistoryRuns] = useState([]);
  const [selectedHistoryId, setSelectedHistoryId] = useState(null);
  const [viewSource, setViewSource] = useState("live");
  const [serverBusy, setServerBusy] = useState(false);
  const [runSummary, setRunSummary] = useState(null);
  const [egressMode, setEgressMode] = useState("local");
  const [proxyConfigured, setProxyConfigured] = useState(false);
  const [proxyReport, setProxyReport] = useState(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const eventSourceRef = useRef(null);
  const streamDoneRef = useRef(false);
  const extractLockRef = useRef(false);
  const runStartMsRef = useRef(null);
  const exportWrapRef = useRef(null);
  const mainRef = useRef(null);
  const progressFillRef = useRef(null);
  const activitySectionRef = useRef(null);
  const historySectionRef = useRef(null);

  const pushLog = useCallback((text, level = "info") => {
    setLogs((prev) => [{ t: formatTime(), text, level }, ...prev.slice(0, 99)]);
  }, []);

  useEffect(() => {
    if (!running) return undefined;
    if (!runStartMsRef.current) runStartMsRef.current = Date.now();
    const id = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - runStartMsRef.current) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (exportWrapRef.current && !exportWrapRef.current.contains(e.target)) {
        setExportOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setExportOpen(false);
        setSidebarOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const selectedSites = useMemo(() => {
    const s = [];
    if (linkedinOn) s.push("linkedin");
    if (indeedOn) s.push("indeed");
    return s;
  }, [linkedinOn, indeedOn]);

  const selectedSiteLabels = useMemo(
    () => selectedSites.map((s) => (s === "linkedin" ? "LinkedIn" : "Indeed")),
    [selectedSites]
  );

  const platformMode = useMemo(() => {
    if (linkedinOn && indeedOn) return "both";
    if (linkedinOn) return "linkedin";
    if (indeedOn) return "indeed";
    return "none";
  }, [linkedinOn, indeedOn]);

  const setPlatformMode = (mode) => {
    if (running || serverBusy) return;
    if (mode === "linkedin") {
      setLinkedinOn(true);
      setIndeedOn(false);
    } else if (mode === "indeed") {
      setLinkedinOn(false);
      setIndeedOn(true);
    } else {
      setLinkedinOn(true);
      setIndeedOn(true);
    }
  };

  const targetTotal = quantity * selectedSites.length;
  const effectiveTarget = total > 0 ? total : targetTotal;
  const progressPct =
    effectiveTarget > 0 ? Math.min(100, (current / effectiveTarget) * 100) : 0;

  const linkedinCount = useMemo(
    () => jobs.filter((j) => j.site === "linkedin").length,
    [jobs]
  );
  const indeedCount = useMemo(
    () => jobs.filter((j) => j.site === "indeed").length,
    [jobs]
  );

  const warnErrorCount = useMemo(
    () => logs.filter((l) => l.level === "warn" || l.level === "error").length,
    [logs]
  );

  const filteredLogs = useMemo(() => {
    if (logFilter === "all") return logs;
    if (logFilter === "info") {
      return logs.filter((l) => l.level === "info" || l.level === "success");
    }
    return logs.filter((l) => l.level === logFilter);
  }, [logs, logFilter]);

  const collator = useMemo(
    () => new Intl.Collator(undefined, { numeric: true, sensitivity: "base" }),
    []
  );

  const filteredJobs = useMemo(() => {
    const q = jobFilter.trim().toLowerCase();
    const list = q
      ? jobs.filter(
          (j) =>
            j.title?.toLowerCase().includes(q) ||
            j.company?.toLowerCase().includes(q) ||
            j.location?.toLowerCase().includes(q) ||
            j.site?.toLowerCase().includes(q)
        )
      : jobs;

    if (viewMode !== "table") return list;

    const sorted = [...list];
    const { key, dir } = tableSort;
    sorted.sort((a, b) => {
      if (key === "id") {
        const diff = (Number(a.id) || 0) - (Number(b.id) || 0);
        return dir === "asc" ? diff : -diff;
      }
      const va = String(a[key] ?? "").trim();
      const vb = String(b[key] ?? "").trim();
      const cmp = collator.compare(va, vb);
      return dir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [jobs, jobFilter, viewMode, tableSort, collator]);

  const toggleTableSort = (key, label) => {
    const nextDir =
      tableSort.key === key && tableSort.dir === "asc" ? "desc" : "asc";
    setTableSort({ key, dir: nextDir });
    setSortAnnouncement(
      `Sorted by ${label}, ${nextDir === "asc" ? "ascending" : "descending"}, ${filteredJobs.length} rows`
    );
  };

  /* GSAP GPU-composited progress bar scaleX */
  useGSAP(
    () => {
      if (!progressFillRef.current) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.to(progressFillRef.current, {
          scaleX: progressPct / 100,
          duration: 0.32,
          ease: "power2.out",
          overwrite: "auto",
        });
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(progressFillRef.current, { scaleX: progressPct / 100 });
      });
    },
    { scope: mainRef, dependencies: [progressPct] }
  );

  /* GSAP restrained stagger when switching viewMode or loading a saved history run */
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const targets = gsap.utils
          .toArray(viewMode === "cards" ? ".job-card" : ".jobs-table tbody tr")
          .slice(0, 8);
        if (targets.length === 0) return;
        gsap.fromTo(
          targets,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: 0.22,
            stagger: 0.03,
            ease: "power2.out",
            clearProps: "transform,opacity",
          }
        );
      });
    },
    { scope: mainRef, dependencies: [viewMode, selectedHistoryId] }
  );

  /* GSAP outcome banner entrance when extraction finishes */
  useGSAP(
    () => {
      if (!runSummary) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".outcome-banner",
          { opacity: 0, y: -6 },
          {
            opacity: 1,
            y: 0,
            duration: 0.24,
            ease: "power2.out",
            clearProps: "transform,opacity",
          }
        );
      });
    },
    { scope: mainRef, dependencies: [runSummary] }
  );

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((cfg) => {
        if (cfg.defaults) {
          const d = { ...INITIAL_DEFAULTS, ...cfg.defaults };
          setDefaultsSnapshot(d);
          setKeywords(d.keywords);
          setLocation(d.location);
          setSeparateLocations(d.separateLocations);
          setLinkedinLocation(d.linkedinLocation);
          setIndeedLocation(d.indeedLocation);
          setPostedWithin(d.postedWithin);
          setCustomHours(d.customHours);
          setSort(d.sort);
          setLinkedinWorkType(d.linkedinWorkType);
          setIndeedWorkType(d.indeedWorkType);
          setLinkedinExperience(d.linkedinExperience);
          setIndeedExperience(d.indeedExperience);
          setIndeedJobType(d.indeedJobType);
          setQuantity(d.quantity);
        }
        if (cfg.built) setBuiltUrls(cfg.built);
        if (cfg.proxy) {
          setProxyConfigured(Boolean(cfg.proxy.configured));
        }
      })
      .catch(() => {});
  }, []);

  const filterState = useMemo(
    () => ({
      keywords,
      location,
      separateLocations,
      linkedinLocation: separateLocations ? linkedinLocation : location,
      indeedLocation: separateLocations ? indeedLocation : location,
      postedWithin,
      customHours,
      sort,
      linkedinWorkType,
      indeedWorkType,
      linkedinExperience,
      indeedExperience,
      indeedJobType,
    }),
    [
      keywords,
      location,
      separateLocations,
      linkedinLocation,
      indeedLocation,
      postedWithin,
      customHours,
      sort,
      linkedinWorkType,
      indeedWorkType,
      linkedinExperience,
      indeedExperience,
      indeedJobType,
    ]
  );

  useEffect(() => {
    if (useCustomUrls) return;
    const t = setTimeout(() => {
      fetchBuiltUrls(buildFilterParams(filterState))
        .then((urls) => {
          setBuiltUrls(urls);
          setLinkedinUrl(urls.linkedin);
          setIndeedUrl(urls.indeed);
        })
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [filterState, useCustomUrls]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/history");
      const data = await res.json();
      setHistoryRuns(data.runs ?? []);
    } catch {
      pushLog("Could not load extraction history", "warn");
    }
  }, [pushLog]);

  useEffect(() => {
    loadHistory();
    fetch("/api/status")
      .then((r) => r.json())
      .then((s) => setServerBusy(Boolean(s.running)))
      .catch(() => {});
  }, [loadHistory]);

  const loadHistoryRun = useCallback(
    async (id) => {
      try {
        const res = await fetch(`/api/history/${id}`);
        if (!res.ok) throw new Error("Not found");
        const run = await res.json();
        setSelectedHistoryId(id);
        setViewSource("history");
        setJobs(run.jobs ?? []);
        setCurrent(run.totalCollected ?? run.jobs?.length ?? 0);
        setTotal((run.quantity ?? 0) * (run.sites?.length ?? 1));
        setStatus("done");
        setRunSummary(run.summary ?? null);
        setEgressMode(run.proxyMode ? "proxy" : "local");
        setProxyReport(run.proxyReport ?? null);
        setSelectedJobKey(null);
        if (run.startedAt && run.finishedAt) {
          const secs = Math.round(
            (new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime()) /
              1000
          );
          setElapsedSec(Math.max(0, secs));
        } else {
          setElapsedSec(0);
        }
        setLogs(
          (run.activityLog ?? []).map((l) => ({
            t: l.t
              ? new Date(l.t).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })
              : "—",
            text: l.text,
            level: l.level ?? "info",
          }))
        );
        setMessage(
          run.summary?.title ??
            `History · ${run.totalCollected ?? 0} jobs · ${run.status}`
        );
        setSidebarOpen(false);
        pushLog(`Loaded history: ${id} (${run.totalCollected ?? 0} jobs)`, "info");
      } catch {
        pushLog(`Failed to load run ${id}`, "error");
      }
    },
    [pushLog]
  );

  const resetFilters = useCallback(() => {
    if (running || serverBusy) return;
    setLinkedinOn(true);
    setIndeedOn(true);
    setKeywords(defaultsSnapshot.keywords);
    setLocation(defaultsSnapshot.location);
    setSeparateLocations(defaultsSnapshot.separateLocations);
    setLinkedinLocation(defaultsSnapshot.linkedinLocation);
    setIndeedLocation(defaultsSnapshot.indeedLocation);
    setPostedWithin(defaultsSnapshot.postedWithin);
    setCustomHours(defaultsSnapshot.customHours);
    setSort(defaultsSnapshot.sort);
    setLinkedinWorkType(defaultsSnapshot.linkedinWorkType);
    setIndeedWorkType(defaultsSnapshot.indeedWorkType);
    setLinkedinExperience(defaultsSnapshot.linkedinExperience);
    setIndeedExperience(defaultsSnapshot.indeedExperience);
    setIndeedJobType(defaultsSnapshot.indeedJobType);
    setQuantity(defaultsSnapshot.quantity);
    setHeadless(true);
    setUseCustomUrls(false);
    setJobFilter("");
  }, [defaultsSnapshot, running, serverBusy]);

  const resetServer = useCallback(async () => {
    await fetch("/api/extract/reset", { method: "POST" });
    setServerBusy(false);
    setRunning(false);
    setStatus("idle");
    extractLockRef.current = false;
    pushLog("Server run lock cleared", "warn");
  }, [pushLog]);

  const cancel = useCallback(() => {
    fetch("/api/extract/cancel", { method: "POST" }).catch(() => {});
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
    extractLockRef.current = false;
    setRunning(false);
    setServerBusy(false);
    setStatus("idle");
    setMessage("Cancelled");
    pushLog("Extraction cancelled", "warn");
  }, [pushLog]);

  const startExtract = useCallback(async () => {
    if (extractLockRef.current) {
      pushLog("Extract already starting…", "warn");
      return;
    }
    if (selectedSites.length === 0) {
      pushLog("Select at least one platform", "warn");
      return;
    }

    const liUrl = useCustomUrls ? linkedinUrl.trim() : builtUrls.linkedin;
    const inUrl = useCustomUrls ? indeedUrl.trim() : builtUrls.indeed;

    if (linkedinOn && !liUrl) {
      pushLog("LinkedIn URL missing", "warn");
      return;
    }
    if (indeedOn && !inUrl) {
      pushLog("Indeed URL missing", "warn");
      return;
    }

    const statusRes = await fetch("/api/status").catch(() => null);
    if (statusRes?.ok) {
      const st = await statusRes.json();
      if (st.running) {
        setServerBusy(true);
        pushLog(
          `Server busy (run ${st.runId ?? "?"}). Wait or click Reset lock.`,
          "error"
        );
        return;
      }
    }

    extractLockRef.current = true;
    streamDoneRef.current = false;
    eventSourceRef.current?.close();
    runStartMsRef.current = Date.now();
    setElapsedSec(0);
    setSidebarOpen(false);

    setViewSource("live");
    setSelectedHistoryId(null);
    setRunSummary(null);
    setSelectedJobKey(null);
    setProxyReport(
      egressMode === "proxy"
        ? { mode: "proxy", totalRotations: 0, rotations: [], summary: null }
        : null
    );
    setLogs([]);
    setJobs([]);
    setScreenshots({});
    setCurrent(0);
    setTotal(targetTotal);
    setRunning(true);
    setServerBusy(true);
    setStatus("running");
    setMessage("Connecting to scraper…");
    setActiveSite(null);

    if (egressMode === "proxy" && !proxyConfigured) {
      pushLog("Proxy mode: add NODEMAVEN_API_KEY to .env and restart API", "error");
      setRunning(false);
      setServerBusy(false);
      setStatus("idle");
      setMessage("Proxy credentials missing in .env");
      extractLockRef.current = false;
      return;
    }

    pushLog(
      `Extract ${selectedSites.join(" + ")} · ${quantity} jobs each · ${postedWithin} · ${egressMode === "proxy" ? "NodeMaven proxy" : "local IP"}`,
      "success"
    );

    const params = new URLSearchParams({
      sites: selectedSites.join(","),
      quantity: String(quantity),
      headless: headless ? "true" : "false",
      proxyMode: egressMode === "proxy" ? "true" : "false",
      ...buildFilterParams(filterState),
      useCustomUrls: useCustomUrls ? "true" : "false",
      linkedinUrl: liUrl,
      indeedUrl: inUrl,
    });

    const es = new EventSource(`/api/extract/stream?${params}`);
    eventSourceRef.current = es;

    const finishStream = (finalStatus, msg) => {
      if (streamDoneRef.current) return;
      streamDoneRef.current = true;
      if (runStartMsRef.current) {
        setElapsedSec(Math.floor((Date.now() - runStartMsRef.current) / 1000));
      }
      setRunning(false);
      setServerBusy(false);
      setStatus(finalStatus);
      setMessage(msg);
      extractLockRef.current = false;
      es.close();
      eventSourceRef.current = null;
      loadHistory();
    };

    es.addEventListener("open", () => {
      pushLog("Connected — live stream active", "success");
    });

    es.addEventListener("log", (e) => {
      const d = JSON.parse(e.data);
      const t = d.t
        ? new Date(d.t).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        : formatTime();
      setLogs((prev) => [{ t, text: d.text, level: d.level ?? "info" }, ...prev.slice(0, 199)]);
    });

    es.addEventListener("ping", () => {
      setServerBusy(true);
      setRunning(true);
    });

    es.addEventListener("run-start", (e) => {
      const d = JSON.parse(e.data);
      setTotal(d.quantity * d.sites.length);
      setRunning(true);
      setMessage("Extraction running…");
      if (d.proxyReport) setProxyReport(d.proxyReport);
      pushLog(`Run ${d.runId} · ${d.quantity} jobs per site`, "info");
    });

    es.addEventListener("proxy-report", (e) => {
      const d = JSON.parse(e.data);
      if (d.proxyReport) setProxyReport(d.proxyReport);
    });

    es.addEventListener("proxy-summary", (e) => {
      const d = JSON.parse(e.data);
      if (d.proxyReport) setProxyReport(d.proxyReport);
    });

    es.addEventListener("proxy-rotation", () => {});
    es.addEventListener("proxy-ip", () => {});
    es.addEventListener("proxy-rotation-complete", () => {});

    es.addEventListener("screenshot", (e) => {
      const d = JSON.parse(e.data);
      setScreenshots((prev) => ({ ...prev, [d.site]: d.path }));
    });

    es.addEventListener("site-start", (e) => {
      const d = JSON.parse(e.data);
      setActiveSite(d.site);
      setMessage(`Extracting ${d.site}…`);
    });

    es.addEventListener("status", (e) => {
      const d = JSON.parse(e.data);
      setMessage(d.message);
    });

    es.addEventListener("progress", (e) => {
      const d = JSON.parse(e.data);
      const siteIndex = selectedSites.indexOf(d.site);
      setCurrent(Math.max(0, siteIndex) * quantity + d.current);
      const target = d.total ?? d.quantity ?? quantity;
      setMessage(`${d.site} · ${d.current} / ${target}`);
      setJobs((prev) => {
        if (prev.some((j) => j.url === d.job.url && j.site === d.job.site))
          return prev;
        return [d.job, ...prev];
      });
    });

    es.addEventListener("plateau", (e) => {
      const d = JSON.parse(e.data);
      setMessage(d.message ?? `Plateau at ${d.collected}/${d.target}`);
    });

    es.addEventListener("block", (e) => {
      const d = JSON.parse(e.data);
      setMessage(`Blocked: ${d.reasons?.join(", ")}`);
    });

    es.addEventListener("error", (e) => {
      try {
        const d = JSON.parse(e.data);
        pushLog(d.message ?? "Error", "error");
        setMessage(d.message ?? "Error");
      } catch {
        /* SSE transport error handled in onerror */
      }
    });

    es.addEventListener("site-complete", (e) => {
      const d = JSON.parse(e.data);
      setMessage(`${d.site}: ${d.count} jobs collected`);
    });

    es.addEventListener("history-saved", (e) => {
      const d = JSON.parse(e.data);
      pushLog(`Saved to output/history/${d.runId}.json`, "success");
      loadHistory();
    });

    es.addEventListener("run-complete", (e) => {
      const d = JSON.parse(e.data);
      setCurrent(d.totalCollected);
      setRunSummary(d.summary ?? null);
      if (d.proxyReport) setProxyReport(d.proxyReport);
      const outcome = d.summary?.outcome ?? d.status;
      pushLog(
        `${d.summary?.title ?? "Complete"}: ${d.totalCollected} jobs (${d.status})`,
        outcome === "success" ? "success" : "warn"
      );
      finishStream(
        outcome === "failed" ? "idle" : "done",
        d.summary?.title ?? `Done — ${d.totalCollected} jobs`
      );
    });

    es.onerror = async () => {
      if (streamDoneRef.current) return;

      if (es.readyState === EventSource.CONNECTING) {
        pushLog("Stream failed to connect (409 busy or server down?)", "error");
        finishStream("idle", "Connection failed");
        return;
      }

      if (es.readyState === EventSource.CLOSED) {
        const st = await fetch("/api/status")
          .then((r) => r.json())
          .catch(() => ({ running: false }));

        if (st.running) {
          pushLog(
            "Browser disconnected UI — scrape may still run on server. Wait or Reset.",
            "warn"
          );
          setRunning(true);
          setServerBusy(true);
          setMessage("Server still running…");
        } else if (!streamDoneRef.current) {
          pushLog("Stream closed before completion", "warn");
          finishStream("idle", "Stream ended");
        }
      }
    };
  }, [
    selectedSites,
    linkedinOn,
    indeedOn,
    linkedinUrl,
    indeedUrl,
    builtUrls,
    useCustomUrls,
    quantity,
    headless,
    filterState,
    targetTotal,
    pushLog,
    loadHistory,
    postedWithin,
    egressMode,
    proxyConfigured,
  ]);

  const handleExport = (format) => {
    setExportOpen(false);
    if (filteredJobs.length === 0) return;
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    if (format === "json") {
      downloadBlob(
        JSON.stringify(filteredJobs, null, 2),
        `jobsy-export-${stamp}.json`,
        "application/json"
      );
      pushLog(`Exported ${filteredJobs.length} jobs as JSON`, "success");
      return;
    }
    const header = ["id", "site", "title", "company", "location", "url"];
    const rows = filteredJobs.map((j) =>
      [j.id, j.site, j.title, j.company, j.location, j.url].map(csvCell).join(",")
    );
    downloadBlob(
      [header.join(","), ...rows].join("\n"),
      `jobsy-export-${stamp}.csv`,
      "text/csv;charset=utf-8;"
    );
    pushLog(`Exported ${filteredJobs.length} jobs as CSV`, "success");
  };

  const handleCopyLogs = async () => {
    const text = filteredLogs
      .map((l) => `[${l.t}] [${l.level.toUpperCase()}] ${l.text}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLogs(true);
      setTimeout(() => setCopiedLogs(false), 1800);
    } catch {
      /* ignore clipboard refusal */
    }
  };

  const jumpToHistory = () => {
    if (window.innerWidth <= 1024) setSidebarOpen(true);
    setTimeout(() => {
      historySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const jumpToActivity = () => {
    activitySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const isLive = running || serverBusy || status === "running";
  const statusLabel = isLive
    ? "Live"
    : viewSource === "history"
      ? "History"
      : status === "done"
        ? "Done"
        : "Idle";

  const sortIconFor = (colKey) => {
    if (tableSort.key !== colKey) return <IconArrowUpDown size={12} />;
    return tableSort.dir === "asc" ? <IconArrowUp size={12} /> : <IconArrowDown size={12} />;
  };

  const renderOutcomeTone = (outcome) => {
    if (outcome === "success" || outcome === "completed") return "semantic-success";
    if (outcome === "failed" || outcome === "blocked" || outcome === "error") {
      return "semantic-error";
    }
    return "semantic-warn";
  };

  return (
    <div className={`app-shell status-${status}`}>
      <a href="#results-region" className="skip-link visually-hidden">
        Skip to results
      </a>

      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="btn-icon mobile-sidebar-btn"
            aria-label="Toggle search filters"
            aria-expanded={sidebarOpen}
            aria-controls="sidebar-filters"
            onClick={() => setSidebarOpen((o) => !o)}
          >
            <IconMenu size={18} />
          </button>

          <div className="brand">
            <img
              className="brand-emblem"
              src={jobsyLogo}
              alt="JOBSY"
              width={28}
              height={28}
            />
            <span className="brand-wordmark">JOBSY</span>
          </div>

          <div
            className="segmented-control platform-switcher"
            role="group"
            aria-label="Target job platform"
          >
            <button
              type="button"
              className={`seg-btn ${platformMode === "linkedin" ? "active" : ""}`}
              disabled={running || serverBusy}
              onClick={() => setPlatformMode("linkedin")}
            >
              LinkedIn
            </button>
            <button
              type="button"
              className={`seg-btn ${platformMode === "indeed" ? "active" : ""}`}
              disabled={running || serverBusy}
              onClick={() => setPlatformMode("indeed")}
            >
              Indeed
            </button>
            <button
              type="button"
              className={`seg-btn ${platformMode === "both" ? "active" : ""}`}
              disabled={running || serverBusy}
              onClick={() => setPlatformMode("both")}
            >
              Both
            </button>
          </div>
        </div>

        <div className="topbar-right">
          <div
            className="segmented-control egress-switcher"
            role="group"
            aria-label="Network mode: local system or proxy"
          >
            <button
              type="button"
              className={`seg-btn ${egressMode === "local" ? "active" : ""}`}
              disabled={running || serverBusy}
              onClick={() => setEgressMode("local")}
            >
              <span className={`status-dot ${egressMode === "local" ? "teal" : "muted"}`} />
              Local system
            </button>
            <button
              type="button"
              className={`seg-btn ${egressMode === "proxy" ? "active" : ""}`}
              disabled={running || serverBusy}
              title={
                proxyConfigured
                  ? "Route Puppeteer via NodeMaven"
                  : "Set NODEMAVEN_API_KEY in .env"
              }
              onClick={() => setEgressMode("proxy")}
            >
              <span
                className={`status-dot ${
                  proxyConfigured ? "teal" : egressMode === "proxy" ? "warn" : "muted"
                }`}
              />
              Proxy
            </button>
          </div>

          <button
            type="button"
            className={`topbar-btn research-btn ${researchMode ? "active" : ""}`}
            aria-label="Research mode"
            aria-pressed={researchMode}
            onClick={() => setResearchMode((r) => !r)}
            title="Toggle URL parameter hints and diagnostic details"
          >
            <IconFlask size={15} />
            <span className="btn-text">Research mode</span>
          </button>

          <button
            type="button"
            className="topbar-btn"
            aria-label="Extraction history"
            title="Jump to Extraction history"
            onClick={jumpToHistory}
          >
            <IconHistory size={15} />
            <span className="btn-text">History</span>
            {historyRuns.length > 0 && (
              <span className="count-badge mono">{historyRuns.length}</span>
            )}
          </button>

          <button
            type="button"
            className="topbar-btn"
            aria-label="Activity logs"
            title="Jump to Activity logs"
            onClick={jumpToActivity}
          >
            {isLive && <span className="status-dot live" />}
            <IconTerminal size={15} />
            <span className="btn-text">Activity</span>
            {warnErrorCount > 0 && (
              <span className="count-badge warn mono">{warnErrorCount}</span>
            )}
          </button>

          <div className="export-wrap" ref={exportWrapRef}>
            <button
              type="button"
              className="topbar-btn export-btn"
              aria-label="Export jobs"
              title="Export jobs"
              disabled={filteredJobs.length === 0}
              aria-expanded={exportOpen}
              onClick={() => setExportOpen((o) => !o)}
            >
              <IconDownload size={15} />
              <span className="btn-text">Export</span>
              <IconChevronDown size={13} />
            </button>
            {exportOpen && (
              <div className="popover-menu" role="menu">
                <button type="button" role="menuitem" onClick={() => handleExport("csv")}>
                  <span>Export CSV</span>
                  <span className="mono text-muted">{filteredJobs.length}</span>
                </button>
                <button type="button" role="menuitem" onClick={() => handleExport("json")}>
                  <span>Export JSON</span>
                  <span className="mono text-muted">{filteredJobs.length}</span>
                </button>
              </div>
            )}
          </div>

          <span
            className={`status-pill topbar-status ${
              isLive ? "semantic-success" : "semantic-neutral"
            }`}
          >
            {isLive && <span className="status-dot live" />}
            {statusLabel}
          </span>
        </div>
      </header>

      <div className="workspace">
        {sidebarOpen && (
          <div className="scrim mobile-only" onClick={() => setSidebarOpen(false)} />
        )}

        <aside id="sidebar-filters" className={`sidebar ${sidebarOpen ? "open" : ""}`} aria-label="Search filters and settings">
          <div className="sidebar-scroll">
            <div className="sidebar-mobile-head">
              <span>Search & Filters</span>
              <button
                type="button"
                className="btn-icon"
                aria-label="Close filters"
                onClick={() => setSidebarOpen(false)}
              >
                <IconX size={16} />
              </button>
            </div>

            {/* 1. Platforms */}
            <section className="rail-section">
              <h2 className="rail-heading">Platforms</h2>
              <div className="platform-grid">
                <label className={`platform-tile ${linkedinOn ? "on linkedin" : ""}`}>
                  <input
                    type="checkbox"
                    checked={linkedinOn}
                    disabled={running || serverBusy}
                    onChange={(e) => setLinkedinOn(e.target.checked)}
                  />
                  <span className="platform-tile-head">
                    <span className="platform-name">LinkedIn</span>
                    {linkedinOn && <IconCheck size={14} />}
                  </span>
                  <span className="platform-sub">
                    {researchMode ? (
                      <span className="mono">f_TPR · f_WT · sortBy</span>
                    ) : (
                      "Guest job search"
                    )}
                  </span>
                </label>

                <label className={`platform-tile ${indeedOn ? "on indeed" : ""}`}>
                  <input
                    type="checkbox"
                    checked={indeedOn}
                    disabled={running || serverBusy}
                    onChange={(e) => setIndeedOn(e.target.checked)}
                  />
                  <span className="platform-tile-head">
                    <span className="platform-name">Indeed</span>
                    {indeedOn && <IconCheck size={14} />}
                  </span>
                  <span className="platform-sub">
                    {researchMode ? (
                      <span className="mono">fromage · sort · sc</span>
                    ) : (
                      "Job board search"
                    )}
                  </span>
                </label>
              </div>
            </section>

            {/* 2. Common filters */}
            <section className="rail-section">
              <h2 className="rail-heading">Common filters</h2>
              <p className="rail-desc">Shared across LinkedIn and Indeed</p>

              <div className="field-group">
                <label className="field-label" htmlFor="jobsy-keywords">
                  Keywords
                </label>
                <div className="input-wrap">
                  <span className="input-leading-icon">
                    <IconSearch size={14} />
                  </span>
                  <input
                    id="jobsy-keywords"
                    className="control-input has-leading-icon"
                    value={keywords}
                    disabled={running || useCustomUrls}
                    onChange={(e) => setKeywords(e.target.value)}
                    placeholder="e.g. software engineer, react developer"
                  />
                </div>
              </div>

              {!separateLocations && (
                <SearchableSelect
                  label="Location"
                  value={location}
                  disabled={running || useCustomUrls}
                  placeholder="Search city, country, or Remote…"
                  onChange={setLocation}
                />
              )}

              <label className="check-control">
                <input
                  type="checkbox"
                  checked={separateLocations}
                  disabled={running || useCustomUrls}
                  onChange={(e) => setSeparateLocations(e.target.checked)}
                />
                <span>Separate location per platform</span>
              </label>

              <ChipGroup
                label="Posted within"
                options={POSTED_OPTIONS}
                value={postedWithin}
                disabled={running || useCustomUrls}
                onChange={setPostedWithin}
              />

              {postedWithin === "custom" && (
                <div className="field-group nested-well">
                  <label className="field-label" htmlFor="jobsy-custom-hours">
                    Custom hours
                  </label>
                  <div className="custom-hours-row">
                    <input
                      id="jobsy-custom-hours"
                      type="number"
                      className="control-input mono"
                      min={1}
                      max={720}
                      value={customHours}
                      disabled={running || useCustomUrls}
                      onChange={(e) =>
                        setCustomHours(
                          Math.min(720, Math.max(1, Number(e.target.value) || 1))
                        )
                      }
                    />
                    <span className="unit-label">hours</span>
                  </div>
                  <p className="field-hint">
                    LinkedIn uses exact seconds (<code className="mono">f_TPR=r{customHours * 3600}</code>). Indeed rounds up to day buckets (<code className="mono">fromage</code>).
                  </p>
                </div>
              )}

              <ChipGroup
                label="Sort order"
                options={SORT_OPTIONS}
                value={sort}
                disabled={running || useCustomUrls}
                onChange={setSort}
                segmented
              />
            </section>

            {/* 3. LinkedIn filters */}
            {linkedinOn && (
              <section className="rail-section">
                <div className="rail-heading-row">
                  <h2 className="rail-heading">
                    <span className="platform-dot li" /> LinkedIn filters
                  </h2>
                  {researchMode && <span className="mono param-code">f_WT · f_E</span>}
                </div>
                {separateLocations && (
                  <SearchableSelect
                    label="Location"
                    value={linkedinLocation}
                    disabled={running || useCustomUrls}
                    onChange={setLinkedinLocation}
                  />
                )}
                <ChipGroup
                  label="Work type"
                  options={WORK_OPTIONS}
                  value={linkedinWorkType}
                  disabled={running || useCustomUrls}
                  onChange={setLinkedinWorkType}
                />
                <ChipGroup
                  label="Experience"
                  options={LINKEDIN_EXP_OPTIONS}
                  value={linkedinExperience}
                  disabled={running || useCustomUrls}
                  onChange={setLinkedinExperience}
                />
                {researchMode && (
                  <p className="field-hint">
                    Maps to <code className="mono">f_WT</code>, <code className="mono">f_E</code> (Fresher = Entry).
                  </p>
                )}
              </section>
            )}

            {/* 4. Indeed filters */}
            {indeedOn && (
              <section className="rail-section">
                <div className="rail-heading-row">
                  <h2 className="rail-heading">
                    <span className="platform-dot in" /> Indeed filters
                  </h2>
                  {researchMode && <span className="mono param-code">explvl · jt · sc</span>}
                </div>
                {separateLocations && (
                  <SearchableSelect
                    label="Location"
                    value={indeedLocation}
                    disabled={running || useCustomUrls}
                    onChange={setIndeedLocation}
                  />
                )}
                <ChipGroup
                  label="Work type"
                  options={WORK_OPTIONS}
                  value={indeedWorkType}
                  disabled={running || useCustomUrls}
                  onChange={setIndeedWorkType}
                />
                <ChipGroup
                  label="Experience"
                  options={INDEED_EXP_OPTIONS}
                  value={indeedExperience}
                  disabled={running || useCustomUrls}
                  onChange={setIndeedExperience}
                />
                <ChipGroup
                  label="Job type"
                  options={INDEED_JOB_TYPE_OPTIONS}
                  value={indeedJobType}
                  disabled={running || useCustomUrls}
                  onChange={setIndeedJobType}
                />
                {researchMode && (
                  <p className="field-hint">
                    Maps to <code className="mono">explvl</code>, <code className="mono">jt</code>, remote <code className="mono">sc</code>.
                  </p>
                )}
              </section>
            )}

            {/* 5. Edit raw URLs manually */}
            <section className="rail-section">
              <label className="check-control">
                <input
                  type="checkbox"
                  checked={useCustomUrls}
                  disabled={running}
                  onChange={(e) => setUseCustomUrls(e.target.checked)}
                />
                <span>Edit raw URLs manually</span>
              </label>
            </section>

            {/* 6. Run settings */}
            <section className="rail-section">
              <h2 className="rail-heading">Run settings</h2>
              <div className="field-group">
                <div className="label-row">
                  <label className="field-label" htmlFor="jobsy-limit-num">
                    Jobs per platform
                  </label>
                  <span className="limit-readout mono">
                    {quantity} / site · {targetTotal} max
                  </span>
                </div>
                <div className="limit-controls">
                  <input
                    type="range"
                    className="range-slider"
                    aria-label="Jobs per platform slider"
                    min={1}
                    max={MAX_JOBS}
                    value={quantity}
                    disabled={running}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                  />
                  <input
                    id="jobsy-limit-num"
                    type="number"
                    className="control-input limit-number mono"
                    min={1}
                    max={MAX_JOBS}
                    value={quantity}
                    disabled={running}
                    onChange={(e) =>
                      setQuantity(
                        Math.min(MAX_JOBS, Math.max(1, Number(e.target.value) || 1))
                      )
                    }
                  />
                </div>
              </div>

              <label className="check-control">
                <input
                  type="checkbox"
                  checked={headless}
                  disabled={running}
                  onChange={(e) => setHeadless(e.target.checked)}
                />
                <span>Headless browser</span>
              </label>
            </section>

            {/* 7. Extraction history */}
            <section className="rail-section history-panel" ref={historySectionRef}>
              <div className="rail-heading-row">
                <h2 className="rail-heading">Extraction history</h2>
                <button
                  type="button"
                  className="btn-secondary-sm"
                  onClick={loadHistory}
                >
                  <IconRefresh size={12} />
                  <span>Refresh</span>
                </button>
              </div>
              <p className="rail-desc">
                Saved in <code className="mono">output/history/</code>
              </p>

              {viewSource === "history" && (
                <button
                  type="button"
                  className="btn-secondary-sm full"
                  onClick={() => {
                    setViewSource("live");
                    setSelectedHistoryId(null);
                  }}
                >
                  <IconRotateCcw size={12} />
                  <span>Back to live view</span>
                </button>
              )}

              <ul className="history-list">
                {historyRuns.length === 0 ? (
                  <li className="history-empty">No saved runs yet</li>
                ) : (
                  historyRuns.map((run) => (
                    <li key={run.id}>
                      <button
                        type="button"
                        className={`history-item ${selectedHistoryId === run.id ? "active" : ""}`}
                        onClick={() => loadHistoryRun(run.id)}
                      >
                        <span className="history-id mono">{run.id}</span>
                        <span className="history-item-meta">
                          <strong className="mono">{run.totalCollected ?? 0} jobs</strong>
                          <span>· {run.sites?.join("+")}</span>
                          <span
                            className={`outcome-tag ${run.outcome ?? run.status}`}
                          >
                            {run.summaryTitle ?? run.status}
                          </span>
                        </span>
                        <span className="history-item-sub">
                          {run.filters?.keywords} · {run.filters?.postedWithin}
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </section>

            {/* 8. Generated URLs */}
            <section className="rail-section url-preview">
              <div className="rail-heading-row">
                <h2 className="rail-heading">
                  <IconLink size={13} /> Generated URLs
                </h2>
              </div>
              {linkedinOn && (
                <div className="url-box">
                  <span className="source-badge linkedin">LI</span>
                  <code className="mono">{useCustomUrls ? linkedinUrl : builtUrls.linkedin}</code>
                </div>
              )}
              {indeedOn && (
                <div className="url-box">
                  <span className="source-badge indeed">IN</span>
                  <code className="mono">{useCustomUrls ? indeedUrl : builtUrls.indeed}</code>
                </div>
              )}
              {useCustomUrls && (
                <div className="custom-url-inputs">
                  {linkedinOn && (
                    <input
                      className="control-input mono"
                      aria-label="Custom LinkedIn URL"
                      value={linkedinUrl}
                      disabled={running}
                      placeholder="Custom LinkedIn URL"
                      onChange={(e) => setLinkedinUrl(e.target.value)}
                    />
                  )}
                  {indeedOn && (
                    <input
                      className="control-input mono"
                      aria-label="Custom Indeed URL"
                      value={indeedUrl}
                      disabled={running}
                      placeholder="Custom Indeed URL"
                      onChange={(e) => setIndeedUrl(e.target.value)}
                    />
                  )}
                </div>
              )}
            </section>
          </div>

          <div className="sidebar-footer">
            {running || serverBusy ? (
              <div className="footer-active-actions">
                <button type="button" className="btn-stop" onClick={cancel}>
                  <IconSquare size={15} />
                  <span>Cancel Extraction</span>
                </button>
                {serverBusy && !running && (
                  <button type="button" className="btn-reset-lock" onClick={resetServer}>
                    <IconAlertTriangle size={14} />
                    <span>Reset server lock</span>
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                className="btn-cta"
                disabled={selectedSites.length === 0}
                onClick={startExtract}
              >
                <IconPlay size={15} />
                <span>Start Extraction</span>
              </button>
            )}

            <button
              type="button"
              className="btn-ghost-reset"
              disabled={running || serverBusy}
              onClick={resetFilters}
            >
              <IconRotateCcw size={13} />
              <span>Reset filters</span>
            </button>
          </div>
        </aside>

        <main className="main" ref={mainRef} id="results-region" aria-busy={running}>
          <div className="visually-hidden" role="status" aria-live="polite">
            {sortAnnouncement}
          </div>

          {viewSource === "history" && (
            <div className="inline-alert semantic-info">
              <span>
                Viewing saved run <strong className="mono">{selectedHistoryId}</strong>
              </span>
              <button
                type="button"
                className="btn-inline"
                onClick={() => {
                  setViewSource("live");
                  setSelectedHistoryId(null);
                }}
              >
                <IconRotateCcw size={13} />
                <span>Back to live view</span>
              </button>
            </div>
          )}

          {runSummary && (
            <section className={`outcome-banner ${renderOutcomeTone(runSummary.outcome)}`}>
              <div className="outcome-head">
                <div className="outcome-title-row">
                  {status === "done" && (
                    <span className="outcome-check">
                      <IconCheck size={14} />
                    </span>
                  )}
                  <strong>{runSummary.title}</strong>
                </div>
                <span className="mono outcome-ratio">
                  {runSummary.collected}/{runSummary.target} ({runSummary.percent}%)
                </span>
              </div>
              {researchMode ? (
                <pre className="outcome-diagnosis">{runSummary.diagnosis}</pre>
              ) : (
                <p className="outcome-diagnosis-brief">
                  {runSummary.diagnosis?.split("\n")[0]}
                </p>
              )}
            </section>
          )}

          {/* Extraction Overview & Live Progress Strip */}
          <section className="surface-card overview-strip">
            <div className="overview-main">
              <div className="overview-status-col">
                <div className="status-line">
                  {status === "done" && !running && (jobs.length > 0 || runSummary) && (
                    <img
                      className="mascot-badge-36"
                      src={jobsyLogo}
                      alt="JOBSY extraction complete"
                      width={36}
                      height={36}
                      decoding="async"
                    />
                  )}
                  <div className="status-text-block">
                    <div className="status-head-row">
                      <h1 className="status-message">{message}</h1>
                      <span className="progress-pct mono">{Math.round(progressPct)}%</span>
                    </div>
                    <p className="status-sub">
                      {activeSite
                        ? `Extracting ${activeSite} · ${current} of ${effectiveTarget}`
                        : `Posted: ${postedWithin === "custom" ? `${customHours}h` : postedWithin} · Sort: ${sort === "date" ? "Newest" : "Relevance"}`}
                    </p>
                  </div>
                </div>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-label="Extraction progress"
                  aria-valuenow={Math.round(progressPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    ref={progressFillRef}
                    className="progress-fill"
                    style={{ transform: `scaleX(${progressPct / 100})` }}
                  />
                </div>
              </div>

              <div className="kpi-strip">
                <div className="kpi-cell">
                  <span className="kpi-label">Extracted</span>
                  <strong className="kpi-val mono">
                    {running || status === "done" ? current : 0}
                    <span className="kpi-sub"> / {effectiveTarget || "—"}</span>
                  </strong>
                </div>
                <div className="kpi-cell">
                  <span className="kpi-label">LinkedIn</span>
                  <strong className="kpi-val mono">{linkedinCount}</strong>
                </div>
                <div className="kpi-cell">
                  <span className="kpi-label">Indeed</span>
                  <strong className="kpi-val mono">{indeedCount}</strong>
                </div>
                <div className="kpi-cell">
                  <span className="kpi-label">Visible</span>
                  <strong className="kpi-val mono">{filteredJobs.length}</strong>
                </div>
                <div className="kpi-cell kpi-cell-mode">
                  <span className="kpi-label">Elapsed · Mode</span>
                  <strong className="kpi-val mono">
                    {formatDuration(elapsedSec)}
                    <span className="kpi-sub"> · {egressMode === "proxy" ? "Proxy" : "Local"}</span>
                  </strong>
                </div>
              </div>
            </div>
          </section>

          {/* Puppeteer Snapshot */}
          {(screenshots.linkedin || screenshots.indeed) && (
            <section className="surface-card browser-preview">
              <div className="section-head-row">
                <h2>Puppeteer snapshot</h2>
              </div>
              <div className="shots">
                {screenshots.linkedin && (
                  <figure>
                    <figcaption>LinkedIn</figcaption>
                    <img src={screenshots.linkedin} alt="LinkedIn browser view" decoding="async" />
                  </figure>
                )}
                {screenshots.indeed && (
                  <figure>
                    <figcaption>Indeed</figcaption>
                    <img src={screenshots.indeed} alt="Indeed browser view" decoding="async" />
                  </figure>
                )}
              </div>
            </section>
          )}

          {/* Sticky Results Toolbar */}
          <div className="results-toolbar">
            <div className="results-search-wrap">
              <span className="input-leading-icon">
                <IconSearch size={14} />
              </span>
              <input
                className="control-input has-leading-icon has-trailing-icon"
                aria-label="Filter extracted results"
                placeholder="Filter results…"
                value={jobFilter}
                onChange={(e) => setJobFilter(e.target.value)}
              />
              {jobFilter && (
                <button
                  type="button"
                  className="input-clear-btn"
                  aria-label="Clear search"
                  onClick={() => setJobFilter("")}
                >
                  <IconX size={13} />
                </button>
              )}
            </div>

            <div className="results-toolbar-meta">
              <span className="results-count mono">
                {filteredJobs.length} {filteredJobs.length === 1 ? "result" : "results"}
                {jobFilter.trim() && jobs.length > 0 ? ` of ${jobs.length}` : ""}
              </span>
              {jobFilter.trim() && (
                <button
                  type="button"
                  className="summary-chip active-search"
                  onClick={() => setJobFilter("")}
                >
                  <span>Filter: “{jobFilter.trim()}”</span>
                  <IconX size={12} />
                </button>
              )}
            </div>

            <div className="segmented-control view-switcher" role="group" aria-label="Results view">
              <button
                type="button"
                className={`seg-btn ${viewMode === "cards" ? "active" : ""}`}
                onClick={() => setViewMode("cards")}
              >
                <IconLayoutGrid size={14} />
                <span>Cards</span>
              </button>
              <button
                type="button"
                className={`seg-btn ${viewMode === "table" ? "active" : ""}`}
                onClick={() => setViewMode("table")}
              >
                <IconTable size={14} />
                <span>Table</span>
              </button>
            </div>
          </div>

          {/* Results States & Views */}
          {(running || serverBusy) && jobs.length === 0 ? (
            <section className="surface-card empty-state">
              <img
                className="mascot-loading"
                src={jobsyLogo}
                alt="JOBSY extracting"
                width={64}
                height={64}
              />
              <span className="status-pill semantic-success">
                <span className="status-dot live" />
                Extracting live results
              </span>
              <h2>{message}</h2>
              <p>
                Targeting up to <strong className="mono">{effectiveTarget}</strong> jobs across{" "}
                {selectedSiteLabels.join(" and ")}. Results stream live as listings load.
              </p>
            </section>
          ) : jobs.length === 0 ? (
            <section className="surface-card empty-state">
              <div className="mascot-frame empty">
                <img
                  className="mascot-empty"
                  src={jobsyLogo}
                  alt="JOBSY"
                  width={88}
                  height={88}
                />
              </div>
              <h2>No jobs extracted yet</h2>
              <p>
                Ready for <strong>{keywords || "your search"}</strong> in{" "}
                <strong>{separateLocations ? `${linkedinLocation} / ${indeedLocation}` : location || "any location"}</strong>{" "}
                (up to <span className="mono">{effectiveTarget}</span> jobs across{" "}
                {selectedSiteLabels.length > 0 ? selectedSiteLabels.join(" & ") : "selected platforms"}).
              </p>
              <button
                type="button"
                className="btn-cta-inline"
                disabled={selectedSites.length === 0 || running || serverBusy}
                onClick={startExtract}
              >
                <IconPlay size={14} />
                <span>Start Extraction</span>
              </button>
            </section>
          ) : filteredJobs.length === 0 ? (
            <section className="surface-card empty-state">
              <img
                className="mascot-filtered"
                src={jobsyLogo}
                alt="JOBSY no matches"
                width={72}
                height={72}
              />
              <h2>No jobs match “{jobFilter.trim()}”</h2>
              <p>
                {jobs.length} extracted job{jobs.length === 1 ? "" : "s"} hidden by your filter.
              </p>
              <button
                type="button"
                className="btn-secondary-sm"
                onClick={() => setJobFilter("")}
              >
                Clear search filter
              </button>
            </section>
          ) : viewMode === "table" ? (
            <div
              className="surface-card table-container"
              role="region"
              aria-labelledby="jobs-table-caption"
              tabIndex={0}
            >
              <table className="jobs-table">
                <caption id="jobs-table-caption" className="visually-hidden">
                  Extracted job listings
                </caption>
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="col-id"
                      aria-sort={
                        tableSort.key === "id"
                          ? tableSort.dir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                    >
                      <button
                        type="button"
                        aria-description="Sortable"
                        onClick={() => toggleTableSort("id", "#")}
                      >
                        <span>#</span>
                        {sortIconFor("id")}
                      </button>
                    </th>
                    <th
                      scope="col"
                      className="col-site"
                      aria-sort={
                        tableSort.key === "site"
                          ? tableSort.dir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                    >
                      <button
                        type="button"
                        aria-description="Sortable"
                        onClick={() => toggleTableSort("site", "Site")}
                      >
                        <span>Site</span>
                        {sortIconFor("site")}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        tableSort.key === "title"
                          ? tableSort.dir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                    >
                      <button
                        type="button"
                        aria-description="Sortable"
                        onClick={() => toggleTableSort("title", "Title")}
                      >
                        <span>Title</span>
                        {sortIconFor("title")}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        tableSort.key === "company"
                          ? tableSort.dir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                    >
                      <button
                        type="button"
                        aria-description="Sortable"
                        onClick={() => toggleTableSort("company", "Company")}
                      >
                        <span>Company</span>
                        {sortIconFor("company")}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        tableSort.key === "location"
                          ? tableSort.dir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                    >
                      <button
                        type="button"
                        aria-description="Sortable"
                        onClick={() => toggleTableSort("location", "Location")}
                      >
                        <span>Location</span>
                        {sortIconFor("location")}
                      </button>
                    </th>
                    <th scope="col" className="col-action">
                      Link
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredJobs.map((job) => {
                    const rowKey = `${job.site}-${job.url}-${job.id}`;
                    const selected = selectedJobKey === rowKey;
                    return (
                      <tr
                        key={rowKey}
                        className={selected ? "selected" : ""}
                        onClick={() => setSelectedJobKey(rowKey)}
                      >
                        <td className="mono text-muted">{job.id}</td>
                        <td>
                          <span className={`source-badge ${job.site}`}>{job.site}</span>
                        </td>
                        <td className="cell-title">{job.title || "—"}</td>
                        <td className="cell-company">{job.company || "—"}</td>
                        <td className="cell-location">{job.location || "—"}</td>
                        <td className="col-action">
                          {job.url ? (
                            <a
                              className="table-link-btn"
                              href={job.url}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span>View Job</span>
                              <IconExternalLink size={12} />
                            </a>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <section aria-labelledby="jobs-cards-heading">
              <h2 id="jobs-cards-heading" className="visually-hidden">
                Extracted job listings
              </h2>
              <div className="job-grid">
              {filteredJobs.map((job) => (
                <article key={`${job.site}-${job.url}-${job.id}`} className="job-card">
                  <header className="job-card-head">
                    <div className="job-card-company">
                      <IconBuilding size={13} />
                      <span>{job.company || "Unknown"}</span>
                    </div>
                    <div className="job-card-badges">
                      <span className="job-id mono">
                        #{String(job.id ?? "").padStart(3, "0")}
                      </span>
                      <span className={`source-badge ${job.site}`}>{job.site}</span>
                    </div>
                  </header>

                  <h3 className="job-card-title">{job.title || "Untitled"}</h3>

                  <div className="job-card-meta">
                    {job.location && (
                      <span className="meta-item">
                        <IconMapPin size={13} />
                        <span>{job.location}</span>
                      </span>
                    )}
                    {job.posted && (
                      <span className="meta-item">
                        <IconClock size={13} />
                        <span>{job.posted}</span>
                      </span>
                    )}
                    {job.salary && <span className="salary-pill">{job.salary}</span>}
                  </div>

                  {Array.isArray(job.tags) && job.tags.length > 0 && (
                    <div className="job-card-tags">
                      {job.tags.slice(0, 4).map((tag) => (
                        <span key={tag} className="skill-tag">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <footer className="job-card-foot">
                    {job.url ? (
                      <a
                        className="view-job-btn"
                        href={job.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span>View Job</span>
                        <IconExternalLink size={13} />
                      </a>
                    ) : (
                      <span className="text-muted">No external URL</span>
                    )}
                  </footer>
                </article>
              ))}
              </div>
            </section>
          )}

          {/* Proxy Panel */}
          <ProxyPanel
            proxyReport={proxyReport}
            egressMode={egressMode}
            proxyConfigured={proxyConfigured}
          />

          {/* Activity Panel */}
          <section className="surface-card activity-panel" ref={activitySectionRef}>
            <div className="activity-head">
              <div className="activity-title">
                {isLive && <span className="status-dot live" />}
                <IconTerminal size={15} />
                <h2>Activity</h2>
                <span className="count-badge mono">{filteredLogs.length}</span>
              </div>

              <div className="activity-controls">
                <div className="activity-filters" role="group" aria-label="Filter logs by level">
                  {[
                    { id: "all", label: "All" },
                    { id: "info", label: "Info" },
                    { id: "warn", label: "Warn" },
                    { id: "error", label: "Error" },
                  ].map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      className={`filter-pill ${logFilter === lvl.id ? "active" : ""}`}
                      onClick={() => setLogFilter(lvl.id)}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>

                <div className="activity-actions">
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    disabled={filteredLogs.length === 0}
                    onClick={handleCopyLogs}
                  >
                    {copiedLogs ? <IconCheck size={13} /> : <IconCopy size={13} />}
                    <span>{copiedLogs ? "Copied" : "Copy"}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    disabled={logs.length === 0}
                    onClick={() => setLogs([])}
                  >
                    <IconTrash size={13} />
                    <span>Clear</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="activity-body">
              {filteredLogs.length === 0 ? (
                <div className="activity-empty">
                  {logs.length === 0 ? "Waiting…" : "No logs match this filter."}
                </div>
              ) : (
                filteredLogs.map((l, i) => (
                  <div key={i} className={`log-line level-${l.level}`}>
                    <span className="log-time mono">{l.t}</span>
                    <span className="log-badge mono">{l.level.toUpperCase()}</span>
                    <span className="log-msg">{l.text}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
