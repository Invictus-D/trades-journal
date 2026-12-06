(() => {
  const STORAGE_KEY = "mono_trade_ledger_v1";
  const THEME_KEY = "mono_trade_theme";
  const CLOUD_CONFIG_KEY = "mono_supabase_config";
  const RISK_SETTINGS_KEY = "mono_risk_settings_v1";
  const ACCOUNTS_KEY = "mono_accounts_v1";
  const ACTIVE_ACCOUNT_KEY = "mono_active_account_v1";
  const PAIRS_KEY = "mono_pairs_v1";
  const DEFAULT_PAIRS = [
    { symbol: "XAUUSD", label: "GOLD", valPerPt: 100, locked: true },
    { symbol: "US100", label: "NASDAQ", valPerPt: 1, locked: true },
    { symbol: "US30", label: "DOW JONES", valPerPt: 1, locked: true },
  ];

  // Optional: Add your Supabase credentials here, or configure them inside the app (Menu -> Cloud Sync)
  const DEFAULT_SUPABASE_URL = "";
  const DEFAULT_SUPABASE_ANON_KEY = "";

  let trades = loadLocalTrades();
  let accounts = loadAccounts();
  let activeAccountId = loadActiveAccountId();
  let pairs = loadPairs();
  let currentScreenshotDataUrl = "";
  let selectedTags = [];
  let supabaseClient = null;
  let currentUser = null;
  let deferredInstallPrompt = null;
  let calendarDate = new Date();
  let selectedDayKey = null;
  let periodMode = "weekly";
  let edgeMode = "setups";

  // DOM References
  const tradeTableBody = document.getElementById("tradeTableBody");
  const emptyState = document.getElementById("emptyState");
  const tradeModal = document.getElementById("tradeModal");
  const riskModal = document.getElementById("riskModal");
  const cloudModal = document.getElementById("cloudModal");
  const installModal = document.getElementById("installModal");
  const imageModal = document.getElementById("imageModal");
  const sidebarDrawer = document.getElementById("sidebarDrawer");
  const sidebarBackdrop = document.getElementById("sidebarBackdrop");
  const activeAccountPill = document.getElementById("activeAccountPill");
  const tradeForm = document.getElementById("tradeForm");
  const modalTitle = document.getElementById("modalTitle");
  const syncModeLabel = document.getElementById("syncModeLabel");
  const installAppBtn = document.getElementById("installAppBtn");

  const filterSymbol = document.getElementById("filterSymbol");
  const filterSide = document.getElementById("filterSide");
  const filterResult = document.getElementById("filterResult");
  const searchInput = document.getElementById("searchInput");

  // Trade Form Fields
  const tradeIdInput = document.getElementById("tradeId");
  const symbolInput = document.getElementById("symbolInput");
  const sideInput = document.getElementById("sideInput");
  const sessionInput = document.getElementById("sessionInput");
  const dateInput = document.getElementById("dateInput");
  const lotInput = document.getElementById("lotInput");
  const pnlInput = document.getElementById("pnlInput");
  const commissionInput = document.getElementById("commissionInput");
  const calcRiskInput = document.getElementById("calcRiskInput");
  const calcSlDistInput = document.getElementById("calcSlDistInput");
  const calcResultInput = document.getElementById("calcResultInput");
  const accountSelect = document.getElementById("accountSelect");
  const accountNameInput = document.getElementById("accountNameInput");
  const startingCapInput = document.getElementById("startingCapInput");
  const dailyLossLimitInput = document.getElementById("dailyLossLimitInput");
  const overallLossLimitInput = document.getElementById("overallLossLimitInput");
  const payoutAmountInput = document.getElementById("payoutAmountInput");
  const payoutNoteInput = document.getElementById("payoutNoteInput");
  const newPairSymbolInput = document.getElementById("newPairSymbolInput");
  const newPairLabelInput = document.getElementById("newPairLabelInput");
  const newPairValInput = document.getElementById("newPairValInput");
  const entryInput = document.getElementById("entryInput");
  const exitInput = document.getElementById("exitInput");
  const slInput = document.getElementById("slInput");
  const tpInput = document.getElementById("tpInput");
  const setupInput = document.getElementById("setupInput");
  const rrInput = document.getElementById("rrInput");
  const notesInput = document.getElementById("notesInput");
  const screenshotInput = document.getElementById("screenshotInput");
  const screenshotPreviewWrap = document.getElementById("screenshotPreviewWrap");
  const screenshotPreview = document.getElementById("screenshotPreview");
  const removeScreenshotBtn = document.getElementById("removeScreenshotBtn");

  // Cloud DOM
  const cloudStatusText = document.getElementById("cloudStatusText");
  const sbUrlInput = document.getElementById("sbUrlInput");
  const sbKeyInput = document.getElementById("sbKeyInput");
  const authSection = document.getElementById("authSection");
  const signedOutBox = document.getElementById("signedOutBox");
  const signedInBox = document.getElementById("signedInBox");
  const userEmailLabel = document.getElementById("userEmailLabel");
  const authEmailInput = document.getElementById("authEmailInput");
  const authPasswordInput = document.getElementById("authPasswordInput");

  // Initialize Theme (5 themes)
  const themeSelect = document.getElementById("themeSelect");
  const THEME_META_COLORS = {
    "mono-dark": "#080808",
    "mono-light": "#f6f6f6",
    "midnight-gold": "#090a0f",
    "terminal-green": "#050a08",
    "ocean-slate": "#0b1120",
    "liquid-glass": "#070a14",
  };

  function applyTheme(themeName) {
    const valid = THEME_META_COLORS[themeName] ? themeName : "mono-dark";
    document.documentElement.setAttribute("data-theme", valid);
    themeSelect.value = valid;
    localStorage.setItem(THEME_KEY, valid);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", THEME_META_COLORS[valid]);
  }

  const savedTheme = localStorage.getItem(THEME_KEY);
  applyTheme(savedTheme === "light" ? "mono-light" : savedTheme === "dark" ? "mono-dark" : savedTheme || "mono-dark");

  themeSelect.addEventListener("change", () => {
    applyTheme(themeSelect.value);
    renderDonuts(trades);
    renderChart(getFilteredTrades());
  });

  // Register Service Worker for PWA + Auto-refresh on new version
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").then((reg) => {
        reg.update().catch(() => {});
      }).catch(() => {});
    });
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  }

  // PWA Install Prompt & Standalone Detection
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;
  if (isStandalone) {
    installAppBtn.hidden = true;
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installAppBtn.hidden = false;
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    installAppBtn.hidden = true;
  });

  installAppBtn.addEventListener("click", async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      if (choice?.outcome === "accepted") {
        installAppBtn.hidden = true;
      }
    } else {
      installModal.hidden = false;
    }
  });

  document.getElementById("closeInstallModalBtn").addEventListener("click", () => {
    installModal.hidden = true;
  });
  document.getElementById("closeInstallOkBtn").addEventListener("click", () => {
    installModal.hidden = true;
  });

  // Event Listeners
  document.getElementById("openModalBtn").addEventListener("click", () => openTradeModal());
  document.getElementById("mobileAddBtn").addEventListener("click", () => openTradeModal());
  document.getElementById("closeModalBtn").addEventListener("click", closeTradeModal);
  document.getElementById("cancelModalBtn").addEventListener("click", closeTradeModal);

  // Sidebar Drawer Controls
  function openSidebar() {
    sidebarDrawer.hidden = false;
    sidebarBackdrop.hidden = false;
  }

  function closeSidebar() {
    sidebarDrawer.hidden = true;
    sidebarBackdrop.hidden = true;
  }

  document.getElementById("openSidebarBtn").addEventListener("click", openSidebar);
  document.getElementById("closeSidebarBtn").addEventListener("click", closeSidebar);
  sidebarBackdrop.addEventListener("click", closeSidebar);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sidebarDrawer.hidden) closeSidebar();
  });

  document.getElementById("cloudModalBtn").addEventListener("click", () => {
    closeSidebar();
    cloudModal.hidden = false;
  });
  document.getElementById("closeCloudModalBtn").addEventListener("click", () => {
    cloudModal.hidden = true;
  });

  // Tab Navigation (Desktop & Mobile)
  function switchTab(tabName) {
    const valid = ["overview", "master", "calendar", "analytics", "log"].includes(tabName) ? tabName : "overview";
    document.querySelectorAll(".tab-view").forEach((view) => {
      const isMatch = view.dataset.tab === valid;
      view.hidden = !isMatch;
      view.classList.toggle("active", isMatch);
    });
    document.querySelectorAll("[data-tab-btn]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tabBtn === valid);
    });
    if (valid === "overview") renderChart(getFilteredTrades());
    if (valid === "master") renderMasterPage();
    if (valid === "analytics") renderDonuts(getAccountTrades());
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  document.getElementById("masterNewAccountBtn").addEventListener("click", () => {
    document.getElementById("newAccountBtn").click();
  });

  document.querySelectorAll("[data-tab-btn]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tabBtn));
  });

  document.getElementById("closeImageModalBtn").addEventListener("click", () => {
    imageModal.hidden = true;
  });

  [tradeModal, riskModal, cloudModal, installModal, imageModal].forEach((modal) => {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.hidden = true;
    });
  });

  [filterSymbol, filterSide, filterResult].forEach((el) =>
    el.addEventListener("change", renderAll)
  );
  searchInput.addEventListener("input", renderAll);

  [entryInput, exitInput, slInput, sideInput].forEach((el) =>
    el.addEventListener("input", updateAutoRRPlaceholder)
  );

  screenshotInput.addEventListener("change", handleScreenshotUpload);
  removeScreenshotBtn.addEventListener("click", () => {
    currentScreenshotDataUrl = "";
    screenshotInput.value = "";
    screenshotPreviewWrap.hidden = true;
  });

  tradeForm.addEventListener("submit", handleFormSubmit);
  document.getElementById("exportCsvBtn").addEventListener("click", exportCsv);
  document.getElementById("exportJsonBtn").addEventListener("click", exportJson);
  document.getElementById("clearAllBtn").addEventListener("click", async () => {
    const acc = getActiveAccount();
    if (!confirm(`Delete all trades for "${acc.name}"?`)) return;
    const toDeleteIds = trades
      .filter((t) => (t.accountId || "acc_default") === acc.id)
      .map((t) => t.id);
    trades = trades.filter((t) => (t.accountId || "acc_default") !== acc.id);
    selectedDayKey = null;
    saveLocalTrades();
    closeSidebar();
    renderAll();
    if (supabaseClient && currentUser && toDeleteIds.length > 0) {
      await supabaseClient.from("trades").delete().in("id", toDeleteIds);
    }
  });
  document.getElementById("importJsonInput").addEventListener("change", importJson);

  // Calendar & Period Breakdown Listeners
  document.getElementById("calPrevBtn").addEventListener("click", () => {
    calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1);
    renderCalendar(getAccountTrades());
  });
  document.getElementById("calNextBtn").addEventListener("click", () => {
    calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1);
    renderCalendar(getAccountTrades());
  });
  document.getElementById("calTodayBtn").addEventListener("click", () => {
    calendarDate = new Date();
    selectedDayKey = null;
    renderAll();
  });
  document.getElementById("clearDayFilterBtn").addEventListener("click", () => {
    selectedDayKey = null;
    renderAll();
  });
  document.getElementById("tabWeeklyBtn").addEventListener("click", () => {
    periodMode = "weekly";
    document.getElementById("tabWeeklyBtn").className = "btn btn-sm btn-primary";
    document.getElementById("tabMonthlyBtn").className = "btn btn-sm btn-ghost";
    renderPeriodTable(getAccountTrades());
  });
  document.getElementById("tabMonthlyBtn").addEventListener("click", () => {
    periodMode = "monthly";
    document.getElementById("tabMonthlyBtn").className = "btn btn-sm btn-primary";
    document.getElementById("tabWeeklyBtn").className = "btn btn-sm btn-ghost";
    renderPeriodTable(getAccountTrades());
  });

  // Account Switcher, Risk, Payout & Custom Pairs Listeners
  accountSelect.addEventListener("change", () => {
    activeAccountId = accountSelect.value;
    localStorage.setItem(ACTIVE_ACCOUNT_KEY, activeAccountId);
    selectedDayKey = null;
    renderAll();
  });

  function openAccountModal() {
    closeSidebar();
    const acc = getActiveAccount();
    accountNameInput.value = acc.name;
    startingCapInput.value = acc.startingCapital;
    dailyLossLimitInput.value = acc.dailyLossLimit;
    overallLossLimitInput.value = acc.overallLossLimit;
    payoutAmountInput.value = "";
    payoutNoteInput.value = "";
    const breached = isAccountBreached(acc);
    document.getElementById("toggleBreachBtn").textContent = breached ? "RESTORE ACCOUNT" : "MARK BREACHED";
    document.getElementById("payoutAccountHeading").textContent = `PAYOUTS FOR: ${acc.name.toUpperCase()}`;
    document.getElementById("clearCycleResetBtn").hidden = !acc.cycleResetAt && !(acc.resetBeforeIds && acc.resetBeforeIds.length);
    renderPayoutHistory();
    renderPairManagerList();
    riskModal.hidden = false;
  }

  document.getElementById("breachNewAccountBtn").addEventListener("click", () => {
    document.getElementById("newAccountBtn").click();
  });

  function restoreOrToggleBreach() {
    const acc = getActiveAccount();
    const m = getAccountMetrics(acc);
    if (m.breached) {
      acc.breached = false;
      if (m.overallDdUsed >= acc.overallLossLimit) {
        acc.cycleResetAt = new Date().toISOString();
        acc.resetBeforeIds = getAccountTrades(acc.id).map((t) => t.id);
      }
    } else {
      acc.breached = true;
    }
    saveAccounts();
    renderAccountSelect();
    renderAll();
  }

  document.getElementById("breachRestoreBtn").addEventListener("click", restoreOrToggleBreach);

  document.getElementById("toggleBreachBtn").addEventListener("click", () => {
    restoreOrToggleBreach();
    openAccountModal();
  });

  document.getElementById("riskModalBtn").addEventListener("click", openAccountModal);
  document.getElementById("closeRiskModalBtn").addEventListener("click", () => (riskModal.hidden = true));
  document.getElementById("cancelRiskModalBtn").addEventListener("click", () => (riskModal.hidden = true));

  document.getElementById("riskForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const acc = getActiveAccount();
    acc.name = accountNameInput.value.trim() || "Account";
    acc.startingCapital = Math.max(1, Number(startingCapInput.value) || 10000);
    acc.dailyLossLimit = Math.max(1, Number(dailyLossLimitInput.value) || 300);
    acc.overallLossLimit = Math.max(1, Number(overallLossLimitInput.value) || 1000);
    saveAccounts();
    renderAccountSelect();
    renderAll();
    riskModal.hidden = true;
  });

  document.getElementById("newAccountBtn").addEventListener("click", () => {
    const idx = accounts.length + 1;
    const newAcc = {
      id: `acc_${Date.now()}`,
      name: `Account ${idx}`,
      startingCapital: 10000,
      dailyLossLimit: 300,
      overallLossLimit: 1000,
      payouts: [],
      cycleResetAt: null,
    };
    accounts.push(newAcc);
    activeAccountId = newAcc.id;
    saveAccounts();
    localStorage.setItem(ACTIVE_ACCOUNT_KEY, activeAccountId);
    renderAccountSelect();
    openAccountModal();
    renderAll();
  });

  document.getElementById("deleteAccountBtn").addEventListener("click", () => {
    if (accounts.length <= 1) {
      alert("At least 1 account must remain.");
      return;
    }
    const acc = getActiveAccount();
    if (!confirm(`Delete account "${acc.name}"? (Trades stay in backup unless cleared)`)) return;
    accounts = accounts.filter((a) => a.id !== acc.id);
    activeAccountId = accounts[0].id;
    saveAccounts();
    localStorage.setItem(ACTIVE_ACCOUNT_KEY, activeAccountId);
    renderAccountSelect();
    openAccountModal();
    renderAll();
  });

  function recordPayout(resetCycle) {
    const amount = Number(payoutAmountInput.value);
    if (!amount || amount <= 0) {
      alert("Enter a valid payout amount ($).");
      return;
    }
    const acc = getActiveAccount();
    if (!Array.isArray(acc.payouts)) acc.payouts = [];
    acc.payouts.unshift({
      id: `pay_${Date.now()}`,
      amount,
      date: new Date().toISOString(),
      note: payoutNoteInput.value.trim(),
    });
    if (resetCycle) {
      acc.cycleResetAt = new Date().toISOString();
      acc.resetBeforeIds = getAccountTrades(acc.id).map((t) => t.id);
    }
    saveAccounts();
    payoutAmountInput.value = "";
    payoutNoteInput.value = "";
    document.getElementById("clearCycleResetBtn").hidden = !acc.cycleResetAt && !(acc.resetBeforeIds && acc.resetBeforeIds.length);
    renderPayoutHistory();
    renderAll();
    alert(
      resetCycle
        ? `Payout of ${formatCurrency(amount)} recorded & "${acc.name}" balance reset to $${acc.startingCapital}!`
        : `Payout of ${formatCurrency(amount)} added to "${acc.name}"!`
    );
  }

  document.getElementById("takePayoutResetBtn").addEventListener("click", () => recordPayout(true));
  document.getElementById("addPayoutOnlyBtn").addEventListener("click", () => recordPayout(false));
  document.getElementById("clearCycleResetBtn").addEventListener("click", () => {
    const acc = getActiveAccount();
    acc.cycleResetAt = null;
    acc.resetBeforeIds = [];
    saveAccounts();
    document.getElementById("clearCycleResetBtn").hidden = true;
    renderAll();
  });

  document.getElementById("addPairBtn").addEventListener("click", () => {
    const sym = newPairSymbolInput.value.trim().toUpperCase().replace(/[^A-Z0-9._-]/g, "");
    const label = newPairLabelInput.value.trim().toUpperCase() || "CUSTOM";
    const valPerPt = Math.max(0.01, Number(newPairValInput.value) || 1);
    if (!sym) return alert("Enter a pair symbol (e.g. EURUSD).");
    if (pairs.some((p) => p.symbol === sym)) return alert(`${sym} already exists.`);
    pairs.push({ symbol: sym, label, valPerPt, locked: false });
    savePairs();
    newPairSymbolInput.value = "";
    newPairLabelInput.value = "";
    newPairValInput.value = "";
    renderPairOptions();
    renderPairManagerList();
    renderAll();
  });

  function updateLotCalculator() {
    const risk = Number(calcRiskInput.value);
    const slDist = Number(calcSlDistInput.value);
    const pairObj = pairs.find((p) => p.symbol === symbolInput.value);
    const valPerPt = pairObj ? pairObj.valPerPt : 1;
    if (risk > 0 && slDist > 0) {
      calcResultInput.value = (risk / (slDist * valPerPt)).toFixed(2);
    } else {
      calcResultInput.value = "";
    }
  }
  [calcRiskInput, calcSlDistInput, symbolInput].forEach((el) =>
    el.addEventListener("input", updateLotCalculator)
  );
  document.getElementById("applyLotCalcBtn").addEventListener("click", () => {
    if (calcResultInput.value) lotInput.value = calcResultInput.value;
  });

  document.querySelectorAll("#tagSelector .tag-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tag = btn.dataset.tag;
      if (selectedTags.includes(tag)) {
        selectedTags = selectedTags.filter((t) => t !== tag);
        btn.classList.remove("active");
      } else {
        selectedTags.push(tag);
        btn.classList.add("active");
      }
    });
  });

  document.getElementById("tabSetupBtn").addEventListener("click", () => {
    edgeMode = "setups";
    document.getElementById("tabSetupBtn").className = "btn btn-sm btn-primary";
    document.getElementById("tabTagsBtn").className = "btn btn-sm btn-ghost";
    renderEdgeTable(getAccountTrades());
  });
  document.getElementById("tabTagsBtn").addEventListener("click", () => {
    edgeMode = "tags";
    document.getElementById("tabTagsBtn").className = "btn btn-sm btn-primary";
    document.getElementById("tabSetupBtn").className = "btn btn-sm btn-ghost";
    renderEdgeTable(getAccountTrades());
  });

  // Cloud Config & Auth Listeners
  function normalizeSupabaseUrl(raw) {
    try {
      const parsed = new URL(raw.trim());
      return `${parsed.protocol}//${parsed.host}`;
    } catch {
      return raw.trim().replace(/\/+$/, "");
    }
  }

  document.getElementById("cloudConfigForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = normalizeSupabaseUrl(sbUrlInput.value);
    const key = sbKeyInput.value.trim();
    if (!url || !key) return;
    if (url.includes("supabase.com/dashboard")) {
      alert("Please paste the API URL (e.g. https://xxxx.supabase.co), NOT the dashboard URL.");
      return;
    }
    sbUrlInput.value = url;
    localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify({ url, key }));
    await initSupabase(url, key);
  });

  document.getElementById("disconnectCloudBtn").addEventListener("click", () => {
    localStorage.removeItem(CLOUD_CONFIG_KEY);
    supabaseClient = null;
    currentUser = null;
    sbUrlInput.value = "";
    sbKeyInput.value = "";
    updateCloudUI();
  });

  document.getElementById("signInBtn").addEventListener("click", async () => {
    if (!supabaseClient) return;
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: authEmailInput.value.trim(),
      password: authPasswordInput.value,
    });
    if (error) return alert(error.message);
    currentUser = data.user;
    updateCloudUI();
    await fetchCloudTrades();
  });

  document.getElementById("signUpBtn").addEventListener("click", async () => {
    if (!supabaseClient) return;
    const { data, error } = await supabaseClient.auth.signUp({
      email: authEmailInput.value.trim(),
      password: authPasswordInput.value,
    });
    if (error) return alert(error.message);
    if (data.user && data.session) {
      currentUser = data.user;
      updateCloudUI();
      await fetchCloudTrades();
    } else {
      alert("Account created! Check your email to confirm, then sign in.");
    }
  });

  document.getElementById("signOutBtn").addEventListener("click", async () => {
    if (!supabaseClient) return;
    await supabaseClient.auth.signOut();
    currentUser = null;
    updateCloudUI();
  });

  document.getElementById("syncNowBtn").addEventListener("click", fetchCloudTrades);
  document.getElementById("uploadLocalBtn").addEventListener("click", pushLocalTradesToCloud);

  // Cloud Initialization
  async function bootCloud() {
    let url = DEFAULT_SUPABASE_URL;
    let key = DEFAULT_SUPABASE_ANON_KEY;
    try {
      const saved = JSON.parse(localStorage.getItem(CLOUD_CONFIG_KEY) || "null");
      if (saved?.url && saved?.key) {
        url = saved.url;
        key = saved.key;
      }
    } catch {}

    if (url && key) {
      sbUrlInput.value = url;
      sbKeyInput.value = key;
      await initSupabase(url, key);
    } else {
      updateCloudUI();
    }
  }

  async function initSupabase(url, key) {
    if (!window.supabase) {
      cloudStatusText.textContent = "Offline: Supabase SDK not loaded. Using local cache.";
      return;
    }
    try {
      const cleanUrl = normalizeSupabaseUrl(url);
      supabaseClient = window.supabase.createClient(cleanUrl, key);
      currentUser = { id: "direct", email: "Zero-Login Cloud Sync" };
      updateCloudUI();
      await fetchCloudTrades();
    } catch (err) {
      cloudStatusText.textContent = `Connection error: ${err.message}`;
    }
  }

  function updateCloudUI() {
    if (!supabaseClient) {
      authSection.hidden = true;
      cloudStatusText.textContent = "Not connected. Enter your Supabase URL & Anon Key to enable cloud sync.";
      syncModeLabel.textContent = "LOCAL MODE";
      return;
    }

    authSection.hidden = false;
    signedOutBox.hidden = true;
    signedInBox.hidden = false;
    userEmailLabel.textContent = "Direct Cloud Sync (No Login Needed)";
    cloudStatusText.textContent = "Connected to Supabase Cloud. All trades auto-sync without login.";
    syncModeLabel.textContent = "CLOUD SYNCED";
  }

  function toCloudRow(t) {
    return {
      id: t.id,
      account_id: t.accountId || "acc_default",
      symbol: t.symbol,
      side: t.side,
      session: t.session || "NY",
      trade_date: t.date,
      lots: Number(t.lots),
      pnl: Number(t.pnl),
      commission: Number(t.commission) || 0,
      entry_price: Number(t.entry),
      exit_price: Number(t.exit),
      sl: t.sl !== null && t.sl !== "" ? Number(t.sl) : null,
      tp: t.tp !== null && t.tp !== "" ? Number(t.tp) : null,
      setup: t.setup || "",
      tags: Array.isArray(t.tags) ? t.tags.join(",") : (t.tags || ""),
      rr: t.rr || "",
      notes: t.notes || "",
      screenshot: t.screenshot || "",
    };
  }

  function fromCloudRow(row) {
    const rawTags = Array.isArray(row.tags)
      ? row.tags
      : String(row.tags || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
    return {
      id: row.id,
      accountId: row.account_id || "acc_default",
      symbol: row.symbol,
      side: row.side,
      session: row.session,
      date: row.trade_date,
      lots: Number(row.lots),
      pnl: Number(row.pnl),
      commission: Number(row.commission) || 0,
      entry: Number(row.entry_price),
      exit: Number(row.exit_price),
      sl: row.sl,
      tp: row.tp,
      setup: row.setup || "",
      tags: rawTags,
      rr: row.rr || "",
      notes: row.notes || "",
      screenshot: row.screenshot || "",
    };
  }

  async function fetchCloudTrades() {
    if (!supabaseClient || !currentUser) return;
    syncModeLabel.textContent = "SYNCING...";

    // Fetch cloud accounts & pairs if app_settings table exists
    try {
      const { data: settingsRow } = await supabaseClient
        .from("app_settings")
        .select("data")
        .eq("id", "main")
        .maybeSingle();
      if (settingsRow?.data) {
        if (Array.isArray(settingsRow.data.accounts) && settingsRow.data.accounts.length > 0) {
          accounts = settingsRow.data.accounts;
          localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
          if (!accounts.some((a) => a.id === activeAccountId)) {
            activeAccountId = accounts[0].id;
            localStorage.setItem(ACTIVE_ACCOUNT_KEY, activeAccountId);
          }
          renderAccountSelect();
        }
        if (Array.isArray(settingsRow.data.pairs) && settingsRow.data.pairs.length > 0) {
          pairs = settingsRow.data.pairs;
          localStorage.setItem(PAIRS_KEY, JSON.stringify(pairs));
          renderPairOptions();
        }
      } else {
        // Push local accounts & pairs on first connect
        syncSettingsToCloud();
      }
    } catch {}

    const { data, error } = await supabaseClient
      .from("trades")
      .select("*")
      .order("trade_date", { ascending: false });

    if (error) {
      syncModeLabel.textContent = "SYNC ERROR";
      alert(`Cloud sync failed: ${error.message}`);
      return;
    }

    if (data && data.length > 0) {
      trades = data.map(fromCloudRow);
      saveLocalTrades();
    }
    syncModeLabel.textContent = "CLOUD SYNCED";
    renderAll();
  }

  async function syncSettingsToCloud() {
    if (!supabaseClient || !currentUser) return;
    try {
      await supabaseClient.from("app_settings").upsert({
        id: "main",
        data: { accounts, pairs },
      });
    } catch {}
  }

  async function upsertCloudTrade(record) {
    if (!supabaseClient || !currentUser) return;
    const { error } = await supabaseClient.from("trades").upsert(toCloudRow(record));
    if (error) {
      alert(`Saved locally, but cloud sync failed: ${error.message}`);
    }
  }

  async function deleteCloudTrade(id) {
    if (!supabaseClient || !currentUser) return;
    const { error } = await supabaseClient.from("trades").delete().eq("id", id);
    if (error) {
      alert(`Deleted locally, but cloud delete failed: ${error.message}`);
    }
  }

  async function pushLocalTradesToCloud() {
    if (!supabaseClient || !currentUser) return;
    if (trades.length === 0) return alert("No local trades to push.");
    const rows = trades.map(toCloudRow);
    const { error } = await supabaseClient.from("trades").upsert(rows);
    if (error) return alert(`Upload failed: ${error.message}`);
    alert(`Synced ${rows.length} trades to cloud!`);
    await fetchCloudTrades();
  }

  function loadAccounts() {
    try {
      const saved = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "null");
      if (Array.isArray(saved) && saved.length > 0) return saved;
      const demoAccounts = [
        {
          id: "acc_demo_1",
          name: "FTMO 100K Funded",
          startingCapital: 100000,
          dailyLossLimit: 5000,
          overallLossLimit: 10000,
          payouts: [
            { id: "pay_demo_1", amount: 3200, date: new Date(Date.now() - 10 * 86400000).toISOString(), note: "Bi-weekly split" },
          ],
          cycleResetAt: null,
          resetBeforeIds: [],
          breached: false,
        },
        {
          id: "acc_demo_2",
          name: "Alpha 25K Phase 1",
          startingCapital: 25000,
          dailyLossLimit: 1250,
          overallLossLimit: 2500,
          payouts: [],
          cycleResetAt: null,
          resetBeforeIds: [],
          breached: false,
        },
        {
          id: "acc_demo_3",
          name: "FundedNext 10K",
          startingCapital: 10000,
          dailyLossLimit: 500,
          overallLossLimit: 1000,
          payouts: [],
          cycleResetAt: null,
          resetBeforeIds: [],
          breached: true,
        },
      ];
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(demoAccounts));
      return demoAccounts;
    } catch {
      return [{
        id: "acc_default",
        name: "Main Account",
        startingCapital: 10000,
        dailyLossLimit: 300,
        overallLossLimit: 1000,
        payouts: [],
        cycleResetAt: null,
      }];
    }
  }

  function saveAccounts() {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    syncSettingsToCloud();
  }

  function loadActiveAccountId() {
    const saved = localStorage.getItem(ACTIVE_ACCOUNT_KEY);
    return accounts.some((a) => a.id === saved) ? saved : accounts[0].id;
  }

  function getActiveAccount() {
    return accounts.find((a) => a.id === activeAccountId) || accounts[0];
  }

  function loadPairs() {
    try {
      const saved = JSON.parse(localStorage.getItem(PAIRS_KEY) || "null");
      if (Array.isArray(saved) && saved.length > 0) return saved;
    } catch {}
    localStorage.setItem(PAIRS_KEY, JSON.stringify(DEFAULT_PAIRS));
    return [...DEFAULT_PAIRS];
  }

  function savePairs() {
    localStorage.setItem(PAIRS_KEY, JSON.stringify(pairs));
    syncSettingsToCloud();
  }

  function getAccountTrades(accId = getActiveAccount().id) {
    return trades.filter((t) => (t.accountId || "acc_default") === accId);
  }

  function getCycleTrades(acc = getActiveAccount()) {
    const list = getAccountTrades(acc.id);
    const resetIds = new Set(Array.isArray(acc.resetBeforeIds) ? acc.resetBeforeIds : []);
    const resetMs = acc.cycleResetAt ? new Date(acc.cycleResetAt).getTime() : null;
    return list.filter((t) => {
      if (resetIds.has(t.id)) return false;
      if (resetMs && new Date(t.date).getTime() < resetMs) return false;
      return true;
    });
  }

  function getAccountMetrics(acc) {
    const accTrades = getAccountTrades(acc.id);
    const cycleTrades = getCycleTrades(acc);
    const cyclePnl = cycleTrades.reduce((s, t) => s + effectivePnl(t), 0);
    const allTimePnl = accTrades.reduce((s, t) => s + effectivePnl(t), 0);
    const payouts = (acc.payouts || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const balance = acc.startingCapital + cyclePnl;
    const growthPct = acc.startingCapital ? (cyclePnl / acc.startingCapital) * 100 : 0;

    const chrono = [...cycleTrades].sort((a, b) => new Date(a.date) - new Date(b.date));
    let equity = acc.startingCapital;
    let peak = acc.startingCapital;
    chrono.forEach((t) => {
      equity += effectivePnl(t);
      if (equity > peak) peak = equity;
    });
    const overallDdUsed = Math.max(0, peak - balance);
    const todayKey = formatYMD(new Date());
    const todayPnl = cycleTrades
      .filter((t) => getDayKey(t.date) === todayKey)
      .reduce((s, t) => s + effectivePnl(t), 0);
    const dailyDdUsed = Math.max(0, -todayPnl);
    const breached = Boolean(acc.breached) || overallDdUsed >= acc.overallLossLimit;
    return { accTrades, cycleTrades, cyclePnl, allTimePnl, payouts, balance, growthPct, overallDdUsed, todayPnl, dailyDdUsed, breached };
  }

  function isAccountBreached(acc) {
    return getAccountMetrics(acc).breached;
  }

  function renderAccountSelect() {
    accountSelect.innerHTML = "";
    accounts.forEach((acc) => {
      const opt = document.createElement("option");
      opt.value = acc.id;
      const breachedTag = isAccountBreached(acc) ? " [BREACHED]" : "";
      opt.textContent = `${acc.name} ($${acc.startingCapital.toLocaleString("en-US")})${breachedTag}`;
      accountSelect.appendChild(opt);
    });
    const active = getActiveAccount();
    accountSelect.value = active.id;
    if (activeAccountPill) {
      const breached = isAccountBreached(active);
      activeAccountPill.textContent = breached ? `${active.name} · BREACHED` : active.name;
      activeAccountPill.className = `badge ${breached ? "badge-breach" : "badge-outline"}`;
    }
  }

  function renderPairOptions() {
    const prevSym = symbolInput.value;
    const prevFilter = filterSymbol.value;
    symbolInput.innerHTML = "";
    filterSymbol.innerHTML = '<option value="ALL">ALL SYMBOLS</option>';
    pairs.forEach((p) => {
      const o1 = document.createElement("option");
      o1.value = p.symbol;
      o1.textContent = `${p.symbol} (${p.label})`;
      symbolInput.appendChild(o1);

      const o2 = document.createElement("option");
      o2.value = p.symbol;
      o2.textContent = `${p.symbol} (${p.label})`;
      filterSymbol.appendChild(o2);
    });
    if (pairs.some((p) => p.symbol === prevSym)) symbolInput.value = prevSym;
    if (prevFilter === "ALL" || pairs.some((p) => p.symbol === prevFilter)) filterSymbol.value = prevFilter;
  }

  function renderPayoutHistory() {
    const wrap = document.getElementById("payoutHistoryList");
    const acc = getActiveAccount();
    const list = Array.isArray(acc.payouts) ? acc.payouts : [];
    wrap.innerHTML = "";
    if (list.length === 0) {
      wrap.innerHTML = `<span class="muted">No payouts recorded yet for ${escapeHtml(acc.name)}.</span>`;
      return;
    }
    list.forEach((p) => {
      const row = document.createElement("div");
      row.className = "payout-item";
      row.innerHTML = `
        <div>
          <strong>${escapeHtml(formatCurrency(p.amount))}</strong> · ${escapeHtml(getDayKey(p.date))}
          <span class="muted"> · ${escapeHtml(p.note || "Cycle Reset")}</span>
        </div>
        <div class="row-actions">
          <button class="btn btn-ghost btn-sm" data-pay-edit="${p.id}" type="button">EDIT</button>
          <button class="btn btn-ghost btn-sm" data-pay-del="${p.id}" type="button">DEL</button>
        </div>
      `;
      wrap.appendChild(row);
    });

    wrap.querySelectorAll("[data-pay-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pay = acc.payouts.find((x) => x.id === btn.dataset.payEdit);
        if (!pay) return;
        const newAmt = prompt("Edit Payout Amount ($):", String(pay.amount));
        if (newAmt === null) return;
        const parsed = Number(newAmt);
        if (!parsed || parsed <= 0) return alert("Enter a valid positive amount.");
        const newNote = prompt("Edit Payout Note:", pay.note || "");
        pay.amount = parsed;
        if (newNote !== null) pay.note = newNote.trim();
        saveAccounts();
        renderPayoutHistory();
        renderAll();
      });
    });

    wrap.querySelectorAll("[data-pay-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pay = acc.payouts.find((x) => x.id === btn.dataset.payDel);
        if (!pay) return;
        if (!confirm(`Delete payout of ${formatCurrency(pay.amount)}?`)) return;
        acc.payouts = acc.payouts.filter((x) => x.id !== pay.id);
        saveAccounts();
        renderPayoutHistory();
        renderAll();
      });
    });
  }

  function renderPairManagerList() {
    const wrap = document.getElementById("pairListWrap");
    wrap.innerHTML = "";
    pairs.forEach((p) => {
      const chip = document.createElement("span");
      chip.className = "pair-chip";
      chip.innerHTML = `<span>${escapeHtml(p.symbol)} <small class="muted">(${escapeHtml(p.label)} · $${p.valPerPt}/pt)</small></span>`;
      if (!p.locked) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.textContent = "✕";
        delBtn.title = `Remove ${p.symbol}`;
        delBtn.addEventListener("click", () => {
          pairs = pairs.filter((x) => x.symbol !== p.symbol);
          savePairs();
          renderPairOptions();
          renderPairManagerList();
          renderAll();
        });
        chip.appendChild(delBtn);
      }
      wrap.appendChild(chip);
    });
  }

  function effectivePnl(t) {
    return (Number(t.pnl) || 0) - (Number(t.commission) || 0);
  }

  // Local Storage Helpers (Offline Cache)
  function loadLocalTrades() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const alreadySeeded = localStorage.getItem("mono_demo_seeded_v2") === "1";
      if (!alreadySeeded && (!raw || raw === "[]")) {
        const seeded = generateDemoTrades(50);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        localStorage.setItem("mono_demo_seeded_v2", "1");
        return seeded;
      }
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function generateDemoTrades(count = 50) {
    const syms = ["XAUUSD", "US100", "US30"];
    const configs = {
      XAUUSD: { base: 2645, step: 8, dec: 2 },
      US100: { base: 21100, step: 95, dec: 1 },
      US30: { base: 44250, step: 180, dec: 1 },
    };
    const sessions = ["NY", "LONDON", "ASIAN", "OVERLAP"];
    const setups = [
      "NY Open Liquidity Sweep",
      "15m FVG Retest",
      "London Breakout",
      "BOS Continuation",
      "VWAP Pullback",
      "PDH Rejection",
    ];
    const tagPool = ["Followed Plan", "FOMO", "Early Exit", "Revenge", "Overtrading", "News Spike"];
    const winNotes = [
      "Clean entry, followed plan.",
      "Waited for confirmation candle.",
      "Scaled out at 2R, trailed rest.",
      "Textbook setup, zero hesitation.",
    ];
    const lossNotes = [
      "Entered too early before close.",
      "Stopped out on news spike.",
      "Counter-trend scalp, poor R:R.",
      "Overtraded mid-session chop.",
    ];

    const list = [];
    const now = Date.now();
    for (let i = 0; i < count; i++) {
      // 22 trades -> acc_demo_1, 18 trades -> acc_demo_2, 10 trades -> acc_demo_3 (breached)
      const accountId = i < 22 ? "acc_demo_1" : i < 40 ? "acc_demo_2" : "acc_demo_3";
      const symbol = syms[i % syms.length];
      const side = i % 2 === 0 ? "BUY" : "SELL";
      const session = sessions[i % sessions.length];
      const cfg = configs[symbol];
      const lots = accountId === "acc_demo_1"
        ? Number((1.0 + (i % 5) * 0.5).toFixed(2))
        : Number((0.25 + (i % 4) * 0.25).toFixed(2));

      const roll = (i * 7 + 3) % 15;
      const isBE = roll === 0;
      const isWin = accountId === "acc_demo_3" ? (i % 4 === 0) : (roll > 0 && roll <= 9);

      const entry = Number((cfg.base + ((i * 13) % 40) - 20).toFixed(cfg.dec));
      const riskDist = Number((cfg.step * (0.6 + (i % 3) * 0.3)).toFixed(cfg.dec));
      const sl = Number((side === "BUY" ? entry - riskDist : entry + riskDist).toFixed(cfg.dec));
      const tp = Number((side === "BUY" ? entry + riskDist * 2.2 : entry - riskDist * 2.2).toFixed(cfg.dec));

      let exit;
      let pnl;
      if (isBE) {
        exit = entry;
        pnl = 0;
      } else if (isWin) {
        const mult = 1.4 + (i % 4) * 0.45;
        exit = Number((side === "BUY" ? entry + riskDist * mult : entry - riskDist * mult).toFixed(cfg.dec));
        pnl = Number((180 * lots * mult).toFixed(2));
      } else {
        exit = sl;
        pnl = Number((-150 * lots).toFixed(2));
      }

      const d = new Date(now - (count - i) * 12 * 3600 * 1000);
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());

      list.push({
        id: `demo_${i + 1}`,
        accountId,
        symbol,
        side,
        session,
        date: d.toISOString().slice(0, 16),
        lots,
        pnl,
        commission: Number((lots * 7).toFixed(2)),
        entry,
        exit,
        sl,
        tp,
        setup: setups[i % setups.length],
        tags: isWin ? ["Followed Plan"] : isBE ? [] : [tagPool[(i % 5) + 1]],
        rr: "",
        notes: isBE ? "Moved SL to breakeven." : isWin ? winNotes[i % winNotes.length] : lossNotes[i % lossNotes.length],
        screenshot: "",
      });
    }
    return list;
  }

  function saveLocalTrades() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trades));
    } catch {
      // Ignore quota errors when cloud is active
    }
  }

  // Formatting Helpers
  function formatCurrency(val) {
    const num = Number(val) || 0;
    const sign = num > 0 ? "+" : num < 0 ? "-" : "";
    return `${sign}$${Math.abs(num).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  function formatDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }

  function getOutcome(tOrPnl) {
    const pnl = typeof tOrPnl === "object" && tOrPnl !== null ? effectivePnl(tOrPnl) : Number(tOrPnl) || 0;
    if (pnl > 0) return "WIN";
    if (pnl < 0) return "LOSS";
    return "BE";
  }

  function computeRR(trade) {
    if (trade.rr && trade.rr.trim() !== "") return trade.rr.trim();
    const entry = Number(trade.entry);
    const exit = Number(trade.exit);
    const sl = Number(trade.sl);
    if (!entry || !exit || !sl) return null;

    const risk = trade.side === "BUY" ? entry - sl : sl - entry;
    const reward = trade.side === "BUY" ? exit - entry : entry - exit;
    if (risk <= 0) return null;
    const ratio = reward / risk;
    return `${ratio.toFixed(2)}R`;
  }

  function updateAutoRRPlaceholder() {
    const calc = computeRR({
      side: sideInput.value,
      entry: entryInput.value,
      exit: exitInput.value,
      sl: slInput.value,
      rr: "",
    });
    rrInput.placeholder = calc ? `Auto: ${calc}` : "Auto-calculated if SL set";
  }

  // Modal Controls
  function syncTagPills() {
    document.querySelectorAll("#tagSelector .tag-pill").forEach((btn) => {
      btn.classList.toggle("active", selectedTags.includes(btn.dataset.tag));
    });
  }

  function openTradeModal(trade = null) {
    tradeForm.reset();
    currentScreenshotDataUrl = "";
    screenshotPreviewWrap.hidden = true;
    selectedTags = [];
    calcResultInput.value = "";

    if (trade) {
      modalTitle.textContent = "EDIT TRADE";
      tradeIdInput.value = trade.id;
      symbolInput.value = trade.symbol;
      sideInput.value = trade.side;
      sessionInput.value = trade.session || "NY";
      dateInput.value = trade.date;
      lotInput.value = trade.lots;
      pnlInput.value = trade.pnl;
      commissionInput.value = trade.commission ?? "";
      entryInput.value = trade.entry;
      exitInput.value = trade.exit;
      slInput.value = trade.sl ?? "";
      tpInput.value = trade.tp ?? "";
      setupInput.value = trade.setup || "";
      rrInput.value = trade.rr || "";
      notesInput.value = trade.notes || "";
      selectedTags = Array.isArray(trade.tags) ? [...trade.tags] : [];
      if (trade.screenshot) {
        currentScreenshotDataUrl = trade.screenshot;
        screenshotPreview.src = trade.screenshot;
        screenshotPreviewWrap.hidden = false;
      }
    } else {
      modalTitle.textContent = "LOG NEW TRADE";
      tradeIdInput.value = "";
      const now = new Date();
      now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
      dateInput.value = now.toISOString().slice(0, 16);
    }

    syncTagPills();
    updateAutoRRPlaceholder();
    tradeModal.hidden = false;
    symbolInput.focus();
  }

  function closeTradeModal() {
    tradeModal.hidden = true;
  }

  function handleScreenshotUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const maxW = 1200;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        currentScreenshotDataUrl = canvas.toDataURL("image/jpeg", 0.78);
        screenshotPreview.src = currentScreenshotDataUrl;
        screenshotPreviewWrap.hidden = false;
      };
      img.onerror = () => {
        currentScreenshotDataUrl = rawUrl;
        screenshotPreview.src = currentScreenshotDataUrl;
        screenshotPreviewWrap.hidden = false;
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    const id = tradeIdInput.value || `tr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const existingIdx = trades.findIndex((t) => t.id === id);
    const record = {
      id,
      accountId: existingIdx >= 0 ? (trades[existingIdx].accountId || getActiveAccount().id) : getActiveAccount().id,
      symbol: symbolInput.value,
      side: sideInput.value,
      session: sessionInput.value,
      date: dateInput.value,
      lots: Number(lotInput.value),
      pnl: Number(pnlInput.value),
      commission: commissionInput.value !== "" ? Number(commissionInput.value) : 0,
      entry: Number(entryInput.value),
      exit: Number(exitInput.value),
      sl: slInput.value !== "" ? Number(slInput.value) : null,
      tp: tpInput.value !== "" ? Number(tpInput.value) : null,
      setup: setupInput.value.trim(),
      tags: [...selectedTags],
      rr: rrInput.value.trim(),
      notes: notesInput.value.trim(),
      screenshot: currentScreenshotDataUrl,
    };
    if (existingIdx >= 0) {
      trades[existingIdx] = record;
    } else {
      trades.push(record);
    }

    saveLocalTrades();
    closeTradeModal();
    renderAll();
    await upsertCloudTrade(record);
  }

  // Filtering
  function getDayKey(iso) {
    if (!iso) return "";
    return String(iso).slice(0, 10);
  }

  function getFilteredTrades() {
    const sym = filterSymbol.value;
    const side = filterSide.value;
    const res = filterResult.value;
    const q = searchInput.value.trim().toLowerCase();

    return getAccountTrades()
      .filter((t) => {
        if (selectedDayKey && getDayKey(t.date) !== selectedDayKey) return false;
        if (sym !== "ALL" && t.symbol !== sym) return false;
        if (side !== "ALL" && t.side !== side) return false;
        if (res !== "ALL" && getOutcome(t) !== res) return false;
        if (q) {
          const hay = `${t.symbol} ${t.setup || ""} ${t.notes || ""} ${t.session || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  // Rendering
  function renderAll() {
    const clearDayBtn = document.getElementById("clearDayFilterBtn");
    if (selectedDayKey) {
      clearDayBtn.hidden = false;
      document.getElementById("selectedDayLabel").textContent = selectedDayKey;
    } else {
      clearDayBtn.hidden = true;
    }

    const accTrades = getAccountTrades();
    const filtered = getFilteredTrades();
    document.getElementById("tabLogCount").textContent = String(accTrades.length);
    renderMetrics(accTrades);
    renderRiskAndAccount();
    renderCurrentPeriods(accTrades);
    renderPairCards(accTrades);
    renderDonuts(accTrades);
    renderChart(filtered);
    renderSessionEdge(accTrades);
    renderEdgeTable(accTrades);
    renderCalendar(accTrades);
    renderPeriodTable(accTrades);
    renderMasterPage();
    renderTable(filtered);
  }

  function renderMasterPage() {
    const tbody = document.getElementById("masterTableBody");
    const mobileWrap = document.getElementById("masterMobileCards");
    if (!tbody || !mobileWrap) return;
    tbody.innerHTML = "";
    mobileWrap.innerHTML = "";

    let totalCapital = 0;
    let totalBalance = 0;
    let totalCyclePnl = 0;
    let totalAllTimePnl = 0;
    let totalPayouts = 0;
    let totalTrades = 0;
    let activeCount = 0;
    let breachedCount = 0;

    accounts.forEach((acc) => {
      const m = getAccountMetrics(acc);

      if (m.breached) {
        breachedCount += 1;
      } else {
        activeCount += 1;
        totalCapital += acc.startingCapital;
        totalBalance += m.balance;
        totalCyclePnl += m.cyclePnl;
        totalAllTimePnl += m.allTimePnl;
        totalPayouts += m.payouts;
        totalTrades += m.accTrades.length;
      }

      const pnlCls = m.breached ? "pnl-neg" : m.cyclePnl > 0 ? "pnl-pos" : m.cyclePnl < 0 ? "pnl-neg" : "pnl-be";
      const isCurrent = acc.id === getActiveAccount().id;
      const statusBadges = `${isCurrent ? '<span class="badge badge-solid">ACTIVE</span>' : ""} ${m.breached ? '<span class="badge badge-breach">BREACHED</span>' : ""}`;

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${escapeHtml(acc.name)}</strong> ${statusBadges}</td>
        <td>$${acc.startingCapital.toLocaleString("en-US")}</td>
        <td class="${pnlCls}">$${m.balance.toLocaleString("en-US", { maximumFractionDigits: 0 })}</td>
        <td class="${pnlCls}">${escapeHtml(formatCurrency(m.cyclePnl))}</td>
        <td class="${pnlCls}">${m.growthPct >= 0 ? "+" : ""}${m.growthPct.toFixed(1)}%</td>
        <td class="${m.dailyDdUsed >= acc.dailyLossLimit ? "pnl-neg" : ""}">$${m.dailyDdUsed.toFixed(0)} / $${acc.dailyLossLimit}</td>
        <td class="${m.overallDdUsed >= acc.overallLossLimit ? "pnl-neg" : ""}">$${m.overallDdUsed.toFixed(0)} / $${acc.overallLossLimit}</td>
        <td class="pnl-pos">$${m.payouts.toFixed(0)}</td>
        <td>${m.accTrades.length}</td>
        <td class="text-right"><button class="btn btn-ghost btn-sm" data-open-acc="${acc.id}" type="button">OPEN</button></td>
      `;
      tbody.appendChild(tr);

      const card = document.createElement("div");
      card.className = `mobile-trade-card ${m.breached ? "row-loss" : m.cyclePnl > 0 ? "row-win" : m.cyclePnl < 0 ? "row-loss" : ""}`;
      card.innerHTML = `
        <div class="mtc-top">
          <div class="mtc-title">
            <strong>${escapeHtml(acc.name)}</strong>
            ${statusBadges}
          </div>
          <span class="mtc-pnl ${pnlCls}">$${m.balance.toLocaleString("en-US", { maximumFractionDigits: 0 })}</span>
        </div>
        <div class="mtc-meta">
          <span>Size: $${acc.startingCapital.toLocaleString("en-US")} · Cycle: ${escapeHtml(formatCurrency(m.cyclePnl))}</span>
          <span>Payouts: $${m.payouts.toFixed(0)}</span>
        </div>
        <div class="mtc-meta">
          <span>Daily DD: $${m.dailyDdUsed.toFixed(0)}/$${acc.dailyLossLimit}</span>
          <span>Max DD: $${m.overallDdUsed.toFixed(0)}/$${acc.overallLossLimit}</span>
        </div>
        <div class="mtc-actions">
          <button class="btn btn-ghost btn-sm" data-open-acc="${acc.id}" type="button">OPEN ACCOUNT →</button>
        </div>
      `;
      mobileWrap.appendChild(card);
    });

    document.querySelectorAll("[data-open-acc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeAccountId = btn.dataset.openAcc;
        localStorage.setItem(ACTIVE_ACCOUNT_KEY, activeAccountId);
        selectedDayKey = null;
        renderAccountSelect();
        renderAll();
        switchTab("overview");
      });
    });

    document.getElementById("masterTotalCapital").textContent = `$${totalCapital.toLocaleString("en-US")}`;
    document.getElementById("masterAccountCount").textContent =
      `${activeCount} active${breachedCount ? ` · ${breachedCount} breached (excluded)` : ""}`;

    const balEl = document.getElementById("masterTotalBalance");
    balEl.textContent = `$${totalBalance.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
    balEl.className = `metric-value ${totalCyclePnl > 0 ? "pnl-pos" : totalCyclePnl < 0 ? "pnl-neg" : ""}`;
    document.getElementById("masterTotalCyclePnl").textContent = `Cycle P&L: ${formatCurrency(totalCyclePnl)}`;

    const allEl = document.getElementById("masterAllTimePnl");
    allEl.textContent = formatCurrency(totalAllTimePnl);
    allEl.className = `metric-value ${totalAllTimePnl > 0 ? "pnl-pos" : totalAllTimePnl < 0 ? "pnl-neg" : ""}`;
    document.getElementById("masterTotalTrades").textContent = `${totalTrades} total trades`;
    document.getElementById("masterTotalPayouts").textContent = formatCurrency(totalPayouts);
  }

  function renderMetrics(allTrades) {
    const total = allTrades.length;
    const netPnl = allTrades.reduce((sum, t) => sum + effectivePnl(t), 0);
    const wins = allTrades.filter((t) => effectivePnl(t) > 0);
    const losses = allTrades.filter((t) => effectivePnl(t) < 0);
    const be = allTrades.filter((t) => effectivePnl(t) === 0);

    const winRate = total ? (wins.length / total) * 100 : 0;
    const grossWin = wins.reduce((s, t) => s + effectivePnl(t), 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + effectivePnl(t), 0));
    const pf = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : 0;

    const rValues = allTrades
      .map((t) => computeRR(t))
      .filter(Boolean)
      .map((s) => parseFloat(s.replace(/r$/i, "")))
      .filter((n) => !Number.isNaN(n));
    const avgR = rValues.length
      ? `${(rValues.reduce((a, b) => a + b, 0) / rValues.length).toFixed(2)}R`
      : "—";

    let bestPair = "—";
    let bestPairPnl = -Infinity;
    pairs.forEach((p) => {
      const pairTrades = allTrades.filter((t) => t.symbol === p.symbol);
      if (pairTrades.length === 0) return;
      const sum = pairTrades.reduce((s, t) => s + effectivePnl(t), 0);
      if (sum > bestPairPnl) {
        bestPairPnl = sum;
        bestPair = p.symbol;
      }
    });

    const netPnlEl = document.getElementById("metricNetPnl");
    netPnlEl.textContent = formatCurrency(netPnl);
    netPnlEl.className = `metric-value ${total ? (netPnl > 0 ? "pnl-pos" : netPnl < 0 ? "pnl-neg" : "pnl-be") : ""}`;
    document.getElementById("metricPnlSub").textContent = `${total} trade${total === 1 ? "" : "s"} logged`;

    const wrEl = document.getElementById("metricWinRate");
    wrEl.textContent = `${winRate.toFixed(1)}%`;
    wrEl.className = `metric-value ${total ? (winRate >= 50 ? "pnl-pos" : "pnl-neg") : ""}`;
    document.getElementById("metricWinLoss").textContent = `${wins.length}W · ${losses.length}L · ${be.length}BE`;

    const pfEl = document.getElementById("metricProfitFactor");
    pfEl.textContent = pf === Infinity ? "∞" : pf.toFixed(2);
    pfEl.className = `metric-value ${total ? (pf >= 1 ? "pnl-pos" : "pnl-neg") : ""}`;
    document.getElementById("metricAvgRR").textContent = `Avg R:R ${avgR}`;
    document.getElementById("metricBestPair").textContent = bestPair;
    document.getElementById("metricBestPairPnl").textContent =
      bestPair === "—" ? "No closed trades" : `${formatCurrency(bestPairPnl)} net`;

    // Best Win & Worst Loss Trade
    const bestWin = wins.length ? wins.reduce((a, b) => (effectivePnl(b) > effectivePnl(a) ? b : a)) : null;
    const worstLoss = losses.length ? losses.reduce((a, b) => (effectivePnl(b) < effectivePnl(a) ? b : a)) : null;

    const bestTradeEl = document.getElementById("metricBestTrade");
    bestTradeEl.textContent = bestWin ? formatCurrency(effectivePnl(bestWin)) : "$0.00";
    bestTradeEl.className = `metric-value ${bestWin ? "pnl-pos" : ""}`;
    document.getElementById("metricBestTradeSub").textContent = bestWin
      ? `${bestWin.symbol} ${bestWin.side} · ${getDayKey(bestWin.date)}`
      : "No winning trades";

    const worstTradeEl = document.getElementById("metricWorstTrade");
    worstTradeEl.textContent = worstLoss ? formatCurrency(effectivePnl(worstLoss)) : "$0.00";
    worstTradeEl.className = `metric-value ${worstLoss ? "pnl-neg" : ""}`;
    document.getElementById("metricWorstTradeSub").textContent = worstLoss
      ? `${worstLoss.symbol} ${worstLoss.side} · ${getDayKey(worstLoss.date)}`
      : "No losing trades";

    // Avg Win / Avg Loss & Expectancy
    const avgWin = wins.length ? grossWin / wins.length : 0;
    const avgLoss = losses.length ? grossLoss / losses.length : 0;
    const expectancy = total ? netPnl / total : 0;
    document.getElementById("metricAvgWinLoss").innerHTML =
      `<span class="pnl-pos">+$${avgWin.toFixed(0)}</span> / <span class="pnl-neg">-$${avgLoss.toFixed(0)}</span>`;
    const expEl = document.getElementById("metricExpectancy");
    expEl.textContent = `Expectancy ${formatCurrency(expectancy)}/trade`;
    expEl.className = `metric-sub ${total ? (expectancy > 0 ? "pnl-pos" : expectancy < 0 ? "pnl-neg" : "pnl-be") : ""}`;

    // Win/Loss Streaks (chronological)
    const chrono = [...allTrades].sort((a, b) => new Date(a.date) - new Date(b.date));
    let maxW = 0, maxL = 0, curW = 0, curL = 0;
    chrono.forEach((t) => {
      const p = effectivePnl(t);
      if (p > 0) {
        curW += 1;
        curL = 0;
        if (curW > maxW) maxW = curW;
      } else if (p < 0) {
        curL += 1;
        curW = 0;
        if (curL > maxL) maxL = curL;
      }
    });
    const curLabel = curW > 0 ? `${curW}W streak` : curL > 0 ? `${curL}L streak` : "—";
    document.getElementById("metricStreaks").textContent = `${maxW}W / ${maxL}L`;
    document.getElementById("metricCurrentStreak").textContent = `Current: ${curLabel}`;
  }

  function renderRiskAndAccount() {
    const acc = getActiveAccount();
    const m = getAccountMetrics(acc);
    const todayTradesCount = m.cycleTrades.filter((t) => getDayKey(t.date) === formatYMD(new Date())).length;

    const balEl = document.getElementById("metricBalance");
    balEl.textContent = `$${m.balance.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
    balEl.className = `metric-value ${m.breached ? "pnl-neg" : m.cyclePnl > 0 ? "pnl-pos" : m.cyclePnl < 0 ? "pnl-neg" : ""}`;
    document.getElementById("metricGrowth").textContent =
      `${m.growthPct >= 0 ? "+" : ""}${m.growthPct.toFixed(1)}% · Payouts: $${m.payouts.toFixed(0)}`;

    const todayEl = document.getElementById("metricTodayPnl");
    todayEl.textContent = formatCurrency(m.todayPnl);
    todayEl.className = `metric-value ${todayTradesCount ? (m.todayPnl > 0 ? "pnl-pos" : m.todayPnl < 0 ? "pnl-neg" : "pnl-be") : ""}`;
    document.getElementById("metricFeesSub").textContent =
      `Daily DD: $${m.dailyDdUsed.toFixed(0)}/$${acc.dailyLossLimit} · Max DD: $${m.overallDdUsed.toFixed(0)}/$${acc.overallLossLimit}`;

    const banner = document.getElementById("riskGuardBanner");
    const breachBtn = document.getElementById("breachNewAccountBtn");
    const restoreBtn = document.getElementById("breachRestoreBtn");
    const hitDaily = m.dailyDdUsed >= acc.dailyLossLimit;
    if (hitDaily || m.breached) {
      banner.hidden = false;
      breachBtn.hidden = !m.breached;
      restoreBtn.hidden = !m.breached;
      document.getElementById("riskGuardText").textContent = m.breached
        ? `⚠ ACCOUNT "${acc.name.toUpperCase()}" BREACHED — CREATE NEW ACCOUNT`
        : "⚠ DAILY DRAWDOWN LIMIT REACHED — STOP TRADING FOR TODAY";
      document.getElementById("riskGuardToday").textContent =
        `Daily: -$${m.dailyDdUsed.toFixed(0)}/$${acc.dailyLossLimit} · Overall: -$${m.overallDdUsed.toFixed(0)}/$${acc.overallLossLimit}`;
    } else {
      banner.hidden = true;
      breachBtn.hidden = true;
      restoreBtn.hidden = true;
    }
    renderAccountSelect();
  }

  function renderSessionEdge(allTrades) {
    const tbody = document.getElementById("sessionTableBody");
    tbody.innerHTML = "";
    const sessions = ["NY", "LONDON", "ASIAN", "OVERLAP"];
    sessions.forEach((sess) => {
      const list = allTrades.filter((t) => (t.session || "NY") === sess);
      const count = list.length;
      const wins = list.filter((t) => effectivePnl(t) > 0).length;
      const losses = list.filter((t) => effectivePnl(t) < 0).length;
      const pnl = list.reduce((s, t) => s + effectivePnl(t), 0);
      const wr = count ? ((wins / count) * 100).toFixed(0) : "0";
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${sess}</strong></td>
        <td>${count}</td>
        <td>${wins}W / ${losses}L</td>
        <td>${wr}%</td>
        <td class="text-right ${count ? (pnl > 0 ? "pnl-pos" : pnl < 0 ? "pnl-neg" : "pnl-be") : ""}">${escapeHtml(formatCurrency(pnl))}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderEdgeTable(allTrades) {
    const tbody = document.getElementById("edgeTableBody");
    const emptyEl = document.getElementById("edgeEmpty");
    tbody.innerHTML = "";

    const map = {};
    allTrades.forEach((t) => {
      const keys =
        edgeMode === "tags"
          ? Array.isArray(t.tags) && t.tags.length
            ? t.tags
            : []
          : t.setup
          ? [t.setup]
          : [];
      keys.forEach((k) => {
        if (!map[k]) map[k] = { name: k, count: 0, wins: 0, pnl: 0 };
        map[k].count += 1;
        if (effectivePnl(t) > 0) map[k].wins += 1;
        map[k].pnl += effectivePnl(t);
      });
    });

    const rows = Object.values(map).sort((a, b) => b.pnl - a.pnl);
    if (rows.length === 0) {
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;

    rows.forEach((r) => {
      const wr = r.count ? ((r.wins / r.count) * 100).toFixed(0) : "0";
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${escapeHtml(r.name)}</strong></td>
        <td>${r.count}</td>
        <td>${wr}%</td>
        <td class="text-right ${r.pnl > 0 ? "pnl-pos" : r.pnl < 0 ? "pnl-neg" : "pnl-be"}">${escapeHtml(formatCurrency(r.pnl))}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function getWeekBounds(dateObj) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    const day = (d.getDay() + 6) % 7; // Monday = 0
    const start = new Date(d);
    start.setDate(d.getDate() - day);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { start, end };
  }

  function formatYMD(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function renderCurrentPeriods(allTrades) {
    const now = new Date();
    const { start: wkStart, end: wkEnd } = getWeekBounds(now);
    const wkStartKey = formatYMD(wkStart);
    const wkEndKey = formatYMD(wkEnd);
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const wkTrades = allTrades.filter((t) => {
      const k = getDayKey(t.date);
      return k >= wkStartKey && k <= wkEndKey;
    });
    const moTrades = allTrades.filter((t) => getDayKey(t.date).startsWith(monthPrefix));

    const summarize = (list) => {
      const pnl = list.reduce((s, t) => s + effectivePnl(t), 0);
      const w = list.filter((t) => effectivePnl(t) > 0).length;
      const l = list.filter((t) => effectivePnl(t) < 0).length;
      const wr = list.length ? ((w / list.length) * 100).toFixed(0) : "0";
      return { pnl, sub: `${w}W · ${l}L · ${wr}% WR` };
    };

    const wk = summarize(wkTrades);
    const mo = summarize(moTrades);

    document.getElementById("thisWeekRange").textContent = `${wkStartKey.slice(5)} → ${wkEndKey.slice(5)}`;
    const wkPnlEl = document.getElementById("thisWeekPnl");
    wkPnlEl.textContent = formatCurrency(wk.pnl);
    wkPnlEl.className = `metric-value ${wkTrades.length ? (wk.pnl > 0 ? "pnl-pos" : wk.pnl < 0 ? "pnl-neg" : "pnl-be") : ""}`;
    document.getElementById("thisWeekSub").textContent = wk.sub;

    document.getElementById("thisMonthLabel").textContent = now.toLocaleString("en-US", {
      month: "short",
      year: "numeric",
    }).toUpperCase();
    const moPnlEl = document.getElementById("thisMonthPnl");
    moPnlEl.textContent = formatCurrency(mo.pnl);
    moPnlEl.className = `metric-value ${moTrades.length ? (mo.pnl > 0 ? "pnl-pos" : mo.pnl < 0 ? "pnl-neg" : "pnl-be") : ""}`;
    document.getElementById("thisMonthSub").textContent = mo.sub;
  }

  function renderCalendar(allTrades) {
    const grid = document.getElementById("calendarGrid");
    const titleEl = document.getElementById("calMonthTitle");
    const summaryEl = document.getElementById("calendarMonthSummary");
    grid.innerHTML = "";

    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    titleEl.textContent = new Date(year, month, 1)
      .toLocaleString("en-US", { month: "short", year: "numeric" })
      .toUpperCase();

    // Group trades by YYYY-MM-DD
    const byDay = {};
    allTrades.forEach((t) => {
      const k = getDayKey(t.date);
      if (!k) return;
      if (!byDay[k]) byDay[k] = { pnl: 0, count: 0 };
      byDay[k].pnl += effectivePnl(t);
      byDay[k].count += 1;
    });

    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Mon=0..Sun=6
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalSlots = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    let monthPnl = 0;
    let monthCount = 0;
    let weekPnl = 0;
    let weekCount = 0;

    for (let i = 0; i < totalSlots; i++) {
      const dayNum = i - startOffset + 1;
      const cell = document.createElement("div");

      if (dayNum < 1 || dayNum > daysInMonth) {
        cell.className = "cal-cell cal-empty";
      } else {
        const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
        const info = byDay[key];
        let cls = "cal-cell";

        if (info) {
          monthPnl += info.pnl;
          monthCount += info.count;
          weekPnl += info.pnl;
          weekCount += info.count;
          cls += " cal-clickable";
          cls += info.pnl > 0 ? " cal-win" : info.pnl < 0 ? " cal-loss" : " cal-be";
          if (selectedDayKey === key) cls += " cal-selected";

          cell.addEventListener("click", () => {
            selectedDayKey = selectedDayKey === key ? null : key;
            renderAll();
            if (selectedDayKey) {
              switchTab("log");
            }
          });
        }

        cell.className = cls;
        cell.innerHTML = `
          <div class="cal-top">
            <span class="cal-day-num">${dayNum}</span>
            ${info ? `<span class="cal-count">${info.count}t</span>` : ""}
          </div>
          <div class="cal-pnl">${info ? escapeHtml(formatCompactPnl(info.pnl)) : ""}</div>
        `;
      }
      grid.appendChild(cell);

      // End of week -> append Weekly Summary cell
      if ((i + 1) % 7 === 0) {
        const wkCell = document.createElement("div");
        const wkCls = weekCount ? (weekPnl > 0 ? " cal-win" : weekPnl < 0 ? " cal-loss" : " cal-be") : "";
        wkCell.className = `cal-week-cell${wkCls}`;
        wkCell.innerHTML = `
          <div class="cal-top">
            <span class="cal-day-num">WK ${Math.floor(i / 7) + 1}</span>
            ${weekCount ? `<span class="cal-count">${weekCount}t</span>` : ""}
          </div>
          <div class="cal-pnl">${weekCount ? escapeHtml(formatCompactPnl(weekPnl)) : "—"}</div>
        `;
        grid.appendChild(wkCell);
        weekPnl = 0;
        weekCount = 0;
      }
    }

    summaryEl.textContent = `${monthCount} trades · ${formatCurrency(monthPnl)}`;
  }

  function formatCompactPnl(val) {
    const n = Number(val) || 0;
    const sign = n > 0 ? "+" : n < 0 ? "-" : "";
    const abs = Math.abs(n);
    if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1)}k`;
    return `${sign}$${abs.toFixed(0)}`;
  }

  function renderPeriodTable(allTrades) {
    const tbody = document.getElementById("periodTableBody");
    const emptyEl = document.getElementById("periodEmpty");
    tbody.innerHTML = "";

    if (allTrades.length === 0) {
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;

    const groups = {};
    allTrades.forEach((t) => {
      const d = new Date(t.date);
      if (Number.isNaN(d.getTime())) return;

      let key;
      let label;
      if (periodMode === "monthly") {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        label = d.toLocaleString("en-US", { month: "short", year: "numeric" }).toUpperCase();
      } else {
        const { start, end } = getWeekBounds(d);
        key = formatYMD(start);
        label = `${key.slice(5)} → ${formatYMD(end).slice(5)}`;
      }

      if (!groups[key]) groups[key] = { key, label, count: 0, wins: 0, losses: 0, pnl: 0 };
      groups[key].count += 1;
      groups[key].pnl += effectivePnl(t);
      if (effectivePnl(t) > 0) groups[key].wins += 1;
      else if (effectivePnl(t) < 0) groups[key].losses += 1;
    });

    Object.values(groups)
      .sort((a, b) => b.key.localeCompare(a.key))
      .forEach((g) => {
        const wr = g.count ? ((g.wins / g.count) * 100).toFixed(0) : "0";
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><strong>${escapeHtml(g.label)}</strong></td>
          <td>${g.count}</td>
          <td>${g.wins}W / ${g.losses}L</td>
          <td>${wr}%</td>
          <td class="text-right ${g.pnl > 0 ? "pnl-pos" : g.pnl < 0 ? "pnl-neg" : "pnl-be"}">${escapeHtml(formatCurrency(g.pnl))}</td>
        `;
        tbody.appendChild(tr);
      });
  }

  function renderPairCards(allTrades) {
    const strip = document.getElementById("pairStrip");
    strip.innerHTML = "";
    pairs.forEach((p) => {
      const list = allTrades.filter((t) => t.symbol === p.symbol);
      const count = list.length;
      const pnl = list.reduce((s, t) => s + effectivePnl(t), 0);
      const wins = list.filter((t) => effectivePnl(t) > 0).length;
      const wr = count ? ((wins / count) * 100).toFixed(0) : "0";
      const pnlCls = count ? (pnl > 0 ? "pnl-pos" : pnl < 0 ? "pnl-neg" : "pnl-be") : "";

      const card = document.createElement("div");
      card.className = "pair-card";
      card.innerHTML = `
        <div class="pair-head">
          <span class="pair-name">${escapeHtml(p.symbol)} <small>${escapeHtml(p.label)}</small></span>
          <span class="pair-count">${count} trade${count === 1 ? "" : "s"}</span>
        </div>
        <div class="pair-stats">
          <span class="pair-pnl ${pnlCls}">${escapeHtml(formatCurrency(pnl))}</span>
          <span class="pair-wr">${wr}% WR</span>
        </div>
      `;
      strip.appendChild(card);
    });
  }

  function renderDonuts(allTrades) {
    const styles = getComputedStyle(document.body);
    const c1 = styles.getPropertyValue("--text").trim() || "#f5f5f5";
    const c2 = styles.getPropertyValue("--text-muted").trim() || "#8c8c8c";
    const c3 = styles.getPropertyValue("--border-strong").trim() || "#404040";
    const track = styles.getPropertyValue("--border").trim() || "#262626";

    const total = allTrades.length;
    const wins = allTrades.filter((t) => effectivePnl(t) > 0).length;
    const losses = allTrades.filter((t) => effectivePnl(t) < 0).length;
    const be = allTrades.filter((t) => effectivePnl(t) === 0).length;
    const wr = total ? `${((wins / total) * 100).toFixed(0)}%` : "0%";

    drawDonut("donutOutcome", "legendOutcome", wr, "WIN RATE", track, [
      { label: "WIN", value: wins, color: c1 },
      { label: "LOSS", value: losses, color: c2 },
      { label: "BE", value: be, color: c3 },
    ]);

    const palette = [c1, c2, c3, track];
    const pairSegments = pairs.map((p, idx) => ({
      label: p.symbol,
      value: allTrades.filter((t) => t.symbol === p.symbol).length,
      color: palette[idx % palette.length],
    }));

    drawDonut("donutSymbol", "legendSymbol", String(total), "TRADES", track, pairSegments);

    const buys = allTrades.filter((t) => t.side === "BUY");
    const sells = allTrades.filter((t) => t.side === "SELL");
    const buyWr = buys.length ? `${((buys.filter((t) => effectivePnl(t) > 0).length / buys.length) * 100).toFixed(0)}% WR` : "0% WR";
    const sellWr = sells.length ? `${((sells.filter((t) => effectivePnl(t) > 0).length / sells.length) * 100).toFixed(0)}% WR` : "0% WR";
    const buyPct = total ? `${((buys.length / total) * 100).toFixed(0)}%` : "0%";

    drawDonut("donutSide", "legendSide", buyPct, "LONG BIAS", track, [
      { label: `BUY (${buyWr})`, value: buys.length, color: c1 },
      { label: `SELL (${sellWr})`, value: sells.length, color: c2 },
    ]);
  }

  function drawDonut(svgId, legendId, centerTop, centerSub, trackColor, segments) {
    const svg = document.getElementById(svgId);
    const legend = document.getElementById(legendId);
    svg.innerHTML = "";
    legend.innerHTML = "";

    const total = segments.reduce((s, seg) => s + seg.value, 0);
    const r = 44;
    const cx = 60;
    const cy = 60;
    const circ = 2 * Math.PI * r;

    // Background track ring
    const bgRing = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    bgRing.setAttribute("cx", cx);
    bgRing.setAttribute("cy", cy);
    bgRing.setAttribute("r", r);
    bgRing.setAttribute("fill", "none");
    bgRing.setAttribute("stroke", trackColor);
    bgRing.setAttribute("stroke-width", "12");
    svg.appendChild(bgRing);

    if (total > 0) {
      let offset = 0;
      const gap = segments.filter((s) => s.value > 0).length > 1 ? 2.5 : 0;

      segments.forEach((seg) => {
        if (seg.value <= 0) return;
        const len = (seg.value / total) * circ;
        const dash = Math.max(len - gap, 1);

        const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        circle.setAttribute("cx", cx);
        circle.setAttribute("cy", cy);
        circle.setAttribute("r", r);
        circle.setAttribute("fill", "none");
        circle.setAttribute("stroke", seg.color);
        circle.setAttribute("stroke-width", "12");
        circle.setAttribute("stroke-dasharray", `${dash.toFixed(2)} ${(circ - dash).toFixed(2)}`);
        circle.setAttribute("stroke-dashoffset", (-offset).toFixed(2));
        circle.setAttribute("transform", `rotate(-90 ${cx} ${cy})`);
        svg.appendChild(circle);

        offset += len;
      });
    }

    // Center text
    const styles = getComputedStyle(document.body);
    const textColor = styles.getPropertyValue("--text").trim() || "#f5f5f5";
    const mutedColor = styles.getPropertyValue("--text-muted").trim() || "#8c8c8c";

    const t1 = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t1.setAttribute("x", cx);
    t1.setAttribute("y", cy - 1);
    t1.setAttribute("text-anchor", "middle");
    t1.setAttribute("fill", textColor);
    t1.setAttribute("font-family", "var(--font-mono)");
    t1.setAttribute("font-size", "17");
    t1.setAttribute("font-weight", "700");
    t1.textContent = centerTop;
    svg.appendChild(t1);

    const t2 = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t2.setAttribute("x", cx);
    t2.setAttribute("y", cy + 14);
    t2.setAttribute("text-anchor", "middle");
    t2.setAttribute("fill", mutedColor);
    t2.setAttribute("font-family", "var(--font-mono)");
    t2.setAttribute("font-size", "8");
    t2.setAttribute("letter-spacing", "1");
    t2.textContent = centerSub;
    svg.appendChild(t2);

    // Legend rows
    segments.forEach((seg) => {
      const pct = total ? ((seg.value / total) * 100).toFixed(0) : "0";
      const row = document.createElement("div");
      row.className = "legend-row";
      row.innerHTML = `
        <span class="legend-left">
          <span class="legend-swatch" style="background:${seg.color}"></span>
          <span>${escapeHtml(seg.label)}</span>
        </span>
        <span class="legend-val">${seg.value} <small class="muted">(${pct}%)</small></span>
      `;
      legend.appendChild(row);
    });
  }

  function renderChart(filteredTrades) {
    const svg = document.getElementById("equityChart");
    const emptyEl = document.getElementById("chartEmpty");
    svg.innerHTML = "";

    if (filteredTrades.length === 0) {
      emptyEl.style.display = "flex";
      return;
    }
    emptyEl.style.display = "none";

    const ordered = [...filteredTrades].sort((a, b) => new Date(a.date) - new Date(b.date));
    let cumulative = 0;
    const points = [0, ...ordered.map((t) => (cumulative += effectivePnl(t)))];

    const W = 800;
    const H = 180;
    const padX = 14;
    const padY = 18;

    const min = Math.min(...points, 0);
    const max = Math.max(...points, 0);
    const span = max - min || 1;

    const toX = (idx) => padX + (idx / Math.max(points.length - 1, 1)) * (W - padX * 2);
    const toY = (val) => H - padY - ((val - min) / span) * (H - padY * 2);

    const styles = getComputedStyle(document.body);
    const lineColor = styles.getPropertyValue("--text").trim() || "#f5f5f5";
    const gridColor = styles.getPropertyValue("--border").trim() || "#262626";

    const zeroY = toY(0);
    const zeroLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
    zeroLine.setAttribute("x1", padX);
    zeroLine.setAttribute("x2", W - padX);
    zeroLine.setAttribute("y1", zeroY);
    zeroLine.setAttribute("y2", zeroY);
    zeroLine.setAttribute("stroke", gridColor);
    zeroLine.setAttribute("stroke-dasharray", "4 4");
    svg.appendChild(zeroLine);

    const coords = points.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(" ");
    const polyline = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    polyline.setAttribute("fill", "none");
    polyline.setAttribute("stroke", lineColor);
    polyline.setAttribute("stroke-width", "2");
    polyline.setAttribute("points", coords);
    svg.appendChild(polyline);

    points.forEach((v, i) => {
      if (i === 0) return;
      const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      dot.setAttribute("cx", toX(i));
      dot.setAttribute("cy", toY(v));
      dot.setAttribute("r", "3");
      dot.setAttribute("fill", lineColor);
      svg.appendChild(dot);
    });
  }

  function renderTable(filteredTrades) {
    const mobileCardsEl = document.getElementById("mobileTradeCards");
    tradeTableBody.innerHTML = "";
    mobileCardsEl.innerHTML = "";

    if (filteredTrades.length === 0) {
      emptyState.style.display = "block";
      return;
    }
    emptyState.style.display = "none";

    filteredTrades.forEach((t) => {
      const tr = document.createElement("tr");
      const rr = computeRR(t) || "—";
      const net = effectivePnl(t);
      const isWin = net > 0;
      const isLoss = net < 0;
      const rowOutcomeClass = isWin ? "row-win" : isLoss ? "row-loss" : "row-be";
      const pnlClass = isWin ? "pnl-pos" : isLoss ? "pnl-neg" : "pnl-be";
      const sideBadgeClass = t.side === "BUY" ? "badge-solid" : "badge-outline";

      const tagHtml =
        Array.isArray(t.tags) && t.tags.length
          ? t.tags.map((tg) => `<span class="tag-chip">${escapeHtml(tg)}</span>`).join("")
          : "";
      const feeLine = t.commission ? ` · Fee $${Number(t.commission).toFixed(2)}` : "";

      tr.className = rowOutcomeClass;

      tr.innerHTML = `
        <td>
          <div>${escapeHtml(formatDate(t.date))}</div>
          <span class="sub-line">${escapeHtml(t.session || "—")}${escapeHtml(feeLine)}</span>
        </td>
        <td><strong>${escapeHtml(t.symbol)}</strong></td>
        <td><span class="badge ${sideBadgeClass}">${escapeHtml(t.side)}</span></td>
        <td>${Number(t.lots).toFixed(2)}</td>
        <td>
          <div>${escapeHtml(String(t.entry))} → ${escapeHtml(String(t.exit))}</div>
        </td>
        <td>
          <div>SL: ${t.sl ?? "—"}</div>
          <span class="sub-line">TP: ${t.tp ?? "—"}</span>
        </td>
        <td>${escapeHtml(rr)}</td>
        <td class="${pnlClass}">${escapeHtml(formatCurrency(net))}</td>
        <td class="notes-cell" title="${escapeHtml(t.notes || "")}">
          <div>${escapeHtml(t.setup || "—")}</div>
          <span class="sub-line">${tagHtml}${escapeHtml(t.notes || "")}</span>
        </td>
        <td class="text-right">
          <div class="row-actions">
            ${t.screenshot ? `<button class="btn btn-ghost btn-sm" data-action="img" data-id="${t.id}" type="button">IMG</button>` : ""}
            <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${t.id}" type="button">EDIT</button>
            <button class="btn btn-ghost btn-sm" data-action="del" data-id="${t.id}" type="button">DEL</button>
          </div>
        </td>
      `;
      tradeTableBody.appendChild(tr);

      // Mobile Card View
      const card = document.createElement("div");
      card.className = `mobile-trade-card ${rowOutcomeClass}`;
      card.innerHTML = `
        <div class="mtc-top">
          <div class="mtc-title">
            <strong>${escapeHtml(t.symbol)}</strong>
            <span class="badge ${sideBadgeClass}">${escapeHtml(t.side)}</span>
            <span class="muted">${Number(t.lots).toFixed(2)}L</span>
          </div>
          <span class="mtc-pnl ${pnlClass}">${escapeHtml(formatCurrency(net))}</span>
        </div>
        <div class="mtc-meta">
          <span>${escapeHtml(formatDate(t.date))} · ${escapeHtml(t.session || "—")}</span>
          <span>R:R ${escapeHtml(rr)}</span>
        </div>
        <div class="mtc-prices">
          ${escapeHtml(String(t.entry))} → ${escapeHtml(String(t.exit))}
          <span class="muted"> · SL ${t.sl ?? "—"} / TP ${t.tp ?? "—"}</span>
        </div>
        ${t.setup || t.notes ? `<div class="mtc-notes"><strong>${escapeHtml(t.setup || "")}</strong>${t.setup && t.notes ? " — " : ""}${escapeHtml(t.notes || "")}</div>` : ""}
        <div class="mtc-actions">
          ${t.screenshot ? `<button class="btn btn-ghost btn-sm" data-action="img" data-id="${t.id}" type="button">IMG</button>` : ""}
          <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${t.id}" type="button">EDIT</button>
          <button class="btn btn-ghost btn-sm" data-action="del" data-id="${t.id}" type="button">DEL</button>
        </div>
      `;
      mobileCardsEl.appendChild(card);
    });

    const wireActions = (container) => {
      container.querySelectorAll("button[data-action]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.id;
          const action = btn.dataset.action;
          const trade = trades.find((t) => t.id === id);
          if (!trade) return;

          if (action === "edit") {
            openTradeModal(trade);
          } else if (action === "del") {
            if (confirm(`Delete ${trade.symbol} ${trade.side} trade (${formatCurrency(trade.pnl)})?`)) {
              trades = trades.filter((t) => t.id !== id);
              saveLocalTrades();
              renderAll();
              await deleteCloudTrade(id);
            }
          } else if (action === "img" && trade.screenshot) {
            document.getElementById("fullScreenshotImg").src = trade.screenshot;
            imageModal.hidden = false;
          }
        });
      });
    };

    wireActions(tradeTableBody);
    wireActions(mobileCardsEl);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Export / Import
  function exportCsv() {
    const list = getAccountTrades();
    if (list.length === 0) {
      alert("No trades to export for this account.");
      return;
    }
    const headers = ["Date", "Session", "Symbol", "Side", "Lots", "Entry", "Exit", "SL", "TP", "RR", "GrossPnL", "Fee", "NetPnL", "Setup", "Tags", "Notes"];
    const rows = list.map((t) => [
      t.date,
      t.session || "",
      t.symbol,
      t.side,
      t.lots,
      t.entry,
      t.exit,
      t.sl ?? "",
      t.tp ?? "",
      computeRR(t) || "",
      t.pnl,
      t.commission || 0,
      effectivePnl(t),
      t.setup || "",
      Array.isArray(t.tags) ? t.tags.join("|") : "",
      (t.notes || "").replace(/\n/g, " "),
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    downloadFile(csvContent, `mono-trades-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv");
  }

  function exportJson() {
    downloadFile(
      JSON.stringify(trades, null, 2),
      `mono-trades-backup-${new Date().toISOString().slice(0, 10)}.json`,
      "application/json"
    );
  }

  function importJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || "[]"));
        if (!Array.isArray(parsed)) throw new Error("Invalid format");
        const activeId = getActiveAccount().id;
        trades = parsed.map((t) => ({ ...t, accountId: t.accountId || activeId }));
        saveLocalTrades();
        closeSidebar();
        renderAll();
        if (supabaseClient && currentUser && trades.length > 0) {
          await supabaseClient.from("trades").upsert(trades.map(toCloudRow));
        }
        alert(`Imported ${trades.length} trades.`);
      } catch {
        alert("Invalid JSON backup file.");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  }

  function downloadFile(content, filename, mimeType) {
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

  // Initial Render + Cloud Boot
  renderAccountSelect();
  renderPairOptions();
  renderAll();
  bootCloud();
})();
