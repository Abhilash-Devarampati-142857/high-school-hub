const SUPABASE_URL = "https://zgpwuwzkhqmtnbfqafgb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_I8Bygivst5ZM-5LS_LJZfw_1MzbNpuf";
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentUser = null;
let currentProfile = null;
let activeTab = "publications";
let activeSubject = "All";

let dbCache = {
  publications: [],
  ideas: [],
  threads: [],
  communities: [],
  requests: [],
  profilesMap: {},
  innovations: [],
  innovationsSubject: null
};

// ---------- AUTH & PROFILE BOOTSTRAP ----------
async function initAuth() {
  const { data: { session } } = await sb.auth.getSession();
  await syncUserState(session?.user || null);

  sb.auth.onAuthStateChange(async (event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      openModal("authModal");
      switchAuthMode("reset");
    }
    await syncUserState(session?.user || null);
    renderAuthNav();
    renderCurrentTab();
  });
}

async function syncUserState(user) {
  currentUser = user;
  if (!user) {
    currentProfile = null;
    document.getElementById("adminNavBtn").style.display = "none";
    return;
  }

  const isVerified = Boolean(user.email_confirmed_at);
  let { data: prof } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();

  if (!prof) {
    const meta = user.user_metadata || {};
    const fallbackName = meta.full_name || meta.name || user.email.split("@")[0];
    const baseHandle = (meta.username || user.email.split("@")[0]).replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 18);
    const uniqueHandle = `${baseHandle}_${Math.floor(100 + Math.random() * 900)}`;

    const { data: created } = await sb.from("profiles").insert({
      id: user.id,
      full_name: fallbackName,
      username: uniqueHandle,
      email: user.email,
      email_verified: isVerified
    }).select().single();
    prof = created;
  } else if (prof.email_verified !== isVerified) {
    const { data: updated } = await sb.from("profiles")
      .update({ email_verified: isVerified })
      .eq("id", user.id)
      .select()
      .single();
    prof = updated || prof;
  }

  currentProfile = prof;
  document.getElementById("adminNavBtn").style.display = prof?.is_admin ? "inline-block" : "none";
}

function renderAuthNav() {
  const area = document.getElementById("authNavArea");
  if (!currentUser || !currentProfile) {
    area.innerHTML = `
      <button class="btn btn-outline" onclick="openModal('authModal')">Sign In / Join</button>
      <button class="btn btn-primary" onclick="requireAuthAndOpen('submitModal')">+ Submit</button>
    `;
    return;
  }

  const verifyBadge = currentProfile.email_verified
    ? `<span class="badge badge-verified">✓ Verified</span>`
    : `<span class="badge badge-pending" title="Check your inbox to verify your email">⚠ Unverified</span>`;

  area.innerHTML = `
    <button class="btn btn-outline" style="text-align:left; padding:5px 10px;" onclick="openProfileModal()">
      <div class="user-identity">
        <span class="u-name">${escapeHtml(currentProfile.full_name)} ${verifyBadge}</span>
        <span class="u-handle">@${escapeHtml(currentProfile.username)}</span>
      </div>
    </button>
    <button class="btn btn-primary" onclick="openModal('submitModal')">+ Submit</button>
  `;
}

function switchAuthMode(mode) {
  document.getElementById("authFeedback").textContent = "";
  ["loginForm", "signupForm", "forgotForm", "resetPasswordForm"].forEach((id) => {
    document.getElementById(id).style.display = "none";
  });
  const titles = {
    login: "Sign In to High School Hub",
    signup: "Create Researcher Account",
    forgot: "Reset Password",
    reset: "Set New Password"
  };
  document.getElementById("authModalTitle").textContent = titles[mode];
  document.getElementById(`${mode === "reset" ? "resetPassword" : mode}Form`).style.display = "block";
}

async function signInWithProvider(provider) {
  const { error } = await sb.auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.origin }
  });
  if (error) {
    document.getElementById("authFeedback").textContent = error.message;
  }
}

}

async function handleEmailLogin(e) {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    document.getElementById("authFeedback").textContent = error.message;
    return;
  }
  closeModal("authModal");
}

async function handleEmailSignup(e) {
  e.preventDefault();
  const fullName = document.getElementById("signupFullName").value.trim();
  const username = document.getElementById("signupUsername").value.trim().toLowerCase();
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;

  const { data: taken } = await sb.from("profiles").select("id").eq("username", username).maybeSingle();
  if (taken) {
    document.getElementById("authFeedback").textContent = `Username @${username} is already taken.`;
    return;
  }

  const { error } = await sb.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: window.location.origin,
      data: { full_name: fullName, username }
    }
  });

  if (error) {
    document.getElementById("authFeedback").textContent = error.message;
    return;
  }

  document.getElementById("authFeedback").innerHTML =
    `Verification email sent to <strong>${escapeHtml(email)}</strong>. Click the link in your inbox to verify your account.`;
}

async function handleForgotPassword(e) {
  e.preventDefault();
  const email = document.getElementById("recoveryEmail").value.trim();
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin
  });
  document.getElementById("authFeedback").textContent = error
    ? error.message
    : `Password reset email sent to ${email}. Check your inbox.`;
}

async function handleUpdatePassword(e) {
  e.preventDefault();
  const password = document.getElementById("newPasswordInput").value;
  const { error } = await sb.auth.updateUser({ password });
  if (error) {
    document.getElementById("authFeedback").textContent = error.message;
    return;
  }
  closeModal("authModal");
  alert("Password updated successfully!");
}

async function handleSignOut() {
  await sb.auth.signOut();
  closeModal("profileModal");
  renderAuthNav();
}

function openProfileModal() {
  if (!currentProfile) return;
  const statusBadge = currentProfile.email_verified
    ? `<span class="badge badge-verified">✓ Verified Email (${escapeHtml(currentProfile.email)})</span>`
    : `<span class="badge badge-pending">⚠ Unverified Email (${escapeHtml(currentProfile.email)})</span>`;

  document.getElementById("profileHeaderPreview").innerHTML = `
    <div class="card" style="padding:12px;">
      <div class="user-identity">
        <span class="u-name" style="font-size:1.05rem;">${escapeHtml(currentProfile.full_name)}</span>
        <span class="u-handle">@${escapeHtml(currentProfile.username)}</span>
      </div>
      <div class="card-meta" style="margin-top:8px;">
        ${statusBadge}
        ${currentProfile.github_handle ? `<a class="badge" href="https://github.com/${encodeURIComponent(currentProfile.github_handle)}" target="_blank" rel="noopener">GitHub: ${escapeHtml(currentProfile.github_handle)}</a>` : ""}
        ${currentProfile.orcid_id ? `<a class="badge" href="https://orcid.org/${encodeURIComponent(currentProfile.orcid_id)}" target="_blank" rel="noopener">ORCID: ${escapeHtml(currentProfile.orcid_id)}</a>` : ""}
      </div>
    </div>
  `;

  document.getElementById("profFullName").value = currentProfile.full_name || "";
  document.getElementById("profUsername").value = currentProfile.username || "";
  document.getElementById("profGithub").value = currentProfile.github_handle || "";
  document.getElementById("profOrcid").value = currentProfile.orcid_id || "";
  openModal("profileModal");
}

async function handleSaveProfile(e) {
  e.preventDefault();
  const updates = {
    full_name: document.getElementById("profFullName").value.trim(),
    username: document.getElementById("profUsername").value.trim().toLowerCase(),
    github_handle: document.getElementById("profGithub").value.trim().replace(/^@/, ""),
    orcid_id: document.getElementById("profOrcid").value.trim()
  };

  const { data, error } = await sb.from("profiles").update(updates).eq("id", currentUser.id).select().single();
  if (error) {
    alert(error.message);
    return;
  }
  currentProfile = data;
  renderAuthNav();
  closeModal("profileModal");
}

// ---------- DATA LOADING FROM SUPABASE ----------
async function refreshDatabase() {
  const [pubs, ideas, threads, comms, reqs, profs] = await Promise.all([
    sb.from("publications").select("*").order("created_at", { ascending: false }),
    sb.from("ideas").select("*").order("created_at", { ascending: false }),
    sb.from("threads").select("*").order("created_at", { ascending: false }),
    sb.from("communities").select("*").order("created_at", { ascending: false }),
    sb.from("community_requests").select("*").order("created_at", { ascending: false }),
    sb.from("profiles").select("*")
  ]);

  dbCache.publications = pubs.data || [];
  dbCache.ideas = ideas.data || [];
  dbCache.threads = threads.data || [];
  dbCache.communities = comms.data || [];
  dbCache.requests = reqs.data || [];
  dbCache.profilesMap = Object.fromEntries((profs.data || []).map((p) => [p.id, p]));

  updateCommunityBadges();
  renderCurrentTab();
}

function updateCommunityBadges() {
  const myCommIds = currentUser
    ? dbCache.communities.filter((c) => c.owner_id === currentUser.id).map((c) => c.id)
    : [];
  const pending = dbCache.requests.filter((r) => r.status === "pending" && myCommIds.includes(r.community_id));
  document.getElementById("pendingBadge").textContent = pending.length;
  document.getElementById("inboxCount").textContent = pending.length;
}

// ---------- MULTI-SOURCE LIVE INNOVATIONS FEED ----------
const SUBJECT_QUERIES = {
  All: { openalex: "artificial intelligence OR quantum OR robotics OR CRISPR", arxiv: "cat:cs.AI+OR+cat:physics.pop-ph+OR+cat:q-bio+OR+cat:math.CO", epmc: "synthetic biology OR catalysis" },
  Math: { openalex: "combinatorics OR number theory OR topology", arxiv: "cat:math.CO+OR+cat:math.NT+OR+cat:math.AG", epmc: "mathematical modeling" },
  Physics: { openalex: "quantum computing OR astrophysics OR condensed matter", arxiv: "cat:quant-ph+OR+cat:astro-ph+OR+cat:cond-mat", epmc: "biophysics" },
  Chemistry: { openalex: "catalysis OR organic synthesis OR battery materials", arxiv: "cat:physics.chem-ph", epmc: "catalysis OR molecular synthesis" },
  Biology: { openalex: "CRISPR OR genomics OR neuroscience", arxiv: "cat:q-bio.GN+OR+cat:q-bio.NC", epmc: "CRISPR OR genome editing" },
  Robotics: { openalex: "autonomous robotics OR SLAM OR soft robotics", arxiv: "cat:cs.RO", epmc: "medical robotics" },
  "AI & Tech": { openalex: "large language models OR reinforcement learning", arxiv: "cat:cs.AI+OR+cat:cs.LG", epmc: "machine learning medicine" }
};

async function loadInnovations(force = false) {
  const container = document.getElementById("innovationsList");
  if (!force && dbCache.innovations.length && dbCache.innovationsSubject === activeSubject) {
    renderInnovations();
    return;
  }

  container.innerHTML = `<p class="muted">Fetching live breakthroughs from OpenAlex, arXiv, Europe PMC &amp; Hugging Face...</p>`;
  const cfg = SUBJECT_QUERIES[activeSubject] || SUBJECT_QUERIES.All;
  const results = [];

  try {
    const res = await fetch(`https://api.openalex.org/works?search=${encodeURIComponent(cfg.openalex)}&sort=publication_date:desc&per-page=6`);
    const json = await res.json();
    (json.results || []).forEach((w) => {
      if (!w.title) return;
      results.push({
        source: "OpenAlex",
        subject: activeSubject === "All" ? "STEM" : activeSubject,
        title: w.title,
        authors: (w.authorships || []).slice(0, 3).map((a) => a.author?.display_name).filter(Boolean).join(", ") || "Research Team",
        summary: `Published in ${w.primary_location?.source?.display_name || "Open Access Journal"} (${w.publication_date || "2026"}).`,
        url: w.doi || w.id,
        date: w.publication_date || "2026"
      });
    });
  } catch (_) {}

  try {
    const res = await fetch(`https://export.arxiv.org/api/query?search_query=${cfg.arxiv}&sortBy=submittedDate&sortOrder=descending&max_results=5`);
    const text = await res.text();
    const doc = new DOMParser().parseFromString(text, "text/xml");
    doc.querySelectorAll("entry").forEach((entry) => {
      const title = entry.querySelector("title")?.textContent?.replace(/\s+/g, " ").trim();
      const summary = entry.querySelector("summary")?.textContent?.replace(/\s+/g, " ").trim().slice(0, 210) + "...";
      const link = entry.querySelector("id")?.textContent?.trim();
      const published = (entry.querySelector("published")?.textContent || "").slice(0, 10);
      const authors = Array.from(entry.querySelectorAll("author name")).slice(0, 3).map((n) => n.textContent).join(", ");
      if (title) {
        results.push({ source: "arXiv", subject: activeSubject === "All" ? "Preprint" : activeSubject, title, authors, summary, url: link, date: published });
      }
    });
  } catch (_) {}

  try {
    const res = await fetch(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(cfg.epmc)}&format=json&pageSize=4&sort=P_PDATE_D%20desc`);
    const json = await res.json();
    (json.resultList?.result || []).forEach((r) => {
      if (!r.title) return;
      results.push({
        source: "Europe PMC",
        subject: activeSubject === "All" ? "Bio / Chem" : activeSubject,
        title: r.title,
        authors: r.authorString || "Research Group",
        summary: `Journal: ${r.journalTitle || "Open Science"} • Open Access ID: ${r.id}`,
        url: r.doi ? `https://doi.org/${r.doi}` : `https://europepmc.org/article/MED/${r.pmid || r.id}`,
        date: r.firstPublicationDate || "2026"
      });
    });
  } catch (_) {}

  if (activeSubject === "All" || activeSubject === "AI & Tech" || activeSubject === "Robotics") {
    try {
      const res = await fetch("https://huggingface.co/api/daily_papers");
      const papers = await res.json();
      (papers || []).slice(0, 4).forEach((item) => {
        const p = item.paper || item;
        if (!p.title) return;
        results.push({
          source: "HF Daily Papers",
          subject: "AI & Tech",
          title: p.title,
          authors: (p.authors || []).slice(0, 3).map((a) => a.name).join(", ") || "AI Researchers",
          summary: (p.summary || "").slice(0, 210) + "...",
          url: `https://huggingface.co/papers/${p.id}`,
          date: (p.publishedAt || "").slice(0, 10) || "2026"
        });
      });
    } catch (_) {}
  }

  dbCache.innovations = results;
  dbCache.innovationsSubject = activeSubject;
  renderInnovations();
}

function renderInnovations() {
  const container = document.getElementById("innovationsList");
  const q = document.getElementById("globalSearch").value.trim().toLowerCase();
  const items = dbCache.innovations.filter((item) =>
    !q || item.title.toLowerCase().includes(q) || item.summary.toLowerCase().includes(q)
  );

  if (!items.length) {
    container.innerHTML = `<p class="muted">No live items found right now. Try clicking Refresh Live Feed.</p>`;
    return;
  }

  container.innerHTML = items.map((item, idx) => `
    <article class="card">
      <div>
        <div class="card-meta">
          <span class="badge badge-verified">${escapeHtml(item.source)}</span>
          <span class="badge badge-subject">${escapeHtml(item.subject)}</span>
          <span class="muted" style="margin:0;">${escapeHtml(item.date)}</span>
        </div>
        <h3>${escapeHtml(item.title)}</h3>
        <p class="muted">By ${escapeHtml(item.authors)}</p>
        <p>${escapeHtml(item.summary)}</p>
      </div>
      <div class="card-footer">
        <a class="btn btn-outline btn-sm" href="${escapeHtml(item.url)}" target="_blank" rel="noopener">Read Paper ↗</a>
        <div class="btn-group">
          <button class="btn btn-secondary btn-sm" onclick="discussInnovation(${idx})">💬 Discuss</button>
          <button class="btn btn-secondary btn-sm" onclick="pitchInnovationIdea(${idx})">💡 Pitch Idea</button>
        </div>
      </div>
    </article>
  `).join("");
}

async function discussInnovation(idx) {
  if (!currentUser) {
    openModal("authModal");
    return;
  }
  const item = dbCache.innovations[idx];
  if (!item) return;

  const subject = ["Math", "Physics", "Chemistry", "Biology", "Robotics", "AI & Tech"].includes(item.subject)
    ? item.subject
    : (activeSubject !== "All" ? activeSubject : "AI & Tech");

  const { data: thread, error } = await sb.from("threads").insert({
    subject,
    title: `[Paper Discussion] ${item.title}`,
    author: `${currentProfile.full_name} (@${currentProfile.username})`,
    author_id: currentUser.id,
    body: `${item.summary}\n\nSource Paper (${item.source}): ${item.url}`,
    source_url: item.url,
    replies: []
  }).select().single();

  if (error) {
    alert(error.message);
    return;
  }
  await refreshDatabase();
  switchTab("forums");
  openThread(thread.id);
}

function pitchInnovationIdea(idx) {
  if (!currentUser) {
    openModal("authModal");
    return;
  }
  const item = dbCache.innovations[idx];
  openModal("submitModal", "idea");
  document.getElementById("entryTitle").value = `Replicating / Extending: ${item.title.slice(0, 75)}`;
  document.getElementById("entryLink").value = item.url;
  document.getElementById("entryBody").value = `Based on the recent ${item.source} paper "${item.title}", looking for co-authors to build an open-source implementation or follow-up experiment.`;
}

// ---------- RENDER TABS ----------
function authorBadgeHtml(authorId, fallbackText) {
  const p = dbCache.profilesMap[authorId];
  if (!p) return `<strong>${escapeHtml(fallbackText || "Student Researcher")}</strong>`;
  const gh = p.github_handle ? ` • <a href="https://github.com/${encodeURIComponent(p.github_handle)}" target="_blank" rel="noopener">GitHub</a>` : "";
  const orcid = p.orcid_id ? ` • <a href="https://orcid.org/${encodeURIComponent(p.orcid_id)}" target="_blank" rel="noopener">ORCID</a>` : "";
  return `
    <div class="user-identity" style="margin:4px 0;">
      <span class="u-name">${escapeHtml(p.full_name)} ${p.email_verified ? "✓" : ""}</span>
      <span class="u-handle">@${escapeHtml(p.username)}${gh}${orcid}</span>
    </div>
  `;
}

function matchesFilter(item, fields) {
  const q = document.getElementById("globalSearch").value.trim().toLowerCase();
  const subjectOk = activeSubject === "All" || item.subject === activeSubject;
  if (!subjectOk) return false;
  if (!q) return true;
  return fields.some((f) => String(item[f] || "").toLowerCase().includes(q));
}

function renderPublications() {
  const container = document.getElementById("publicationsList");
  const sortMode = document.getElementById("sortSelect").value;
  let items = dbCache.publications.filter((p) => matchesFilter(p, ["id", "title", "author", "abstract", "subject"]));
  if (sortMode === "featured") items = [...items].sort((a, b) => Number(b.verified) - Number(a.verified));

  if (!items.length) {
    container.innerHTML = `<p class="muted">No publications in this subject yet. Be the first to upload!</p>`;
    return;
  }

  container.innerHTML = items.map((pub) => {
    const commBadges = (pub.communities || [])
      .map((cid) => dbCache.communities.find((c) => c.id === cid))
      .filter(Boolean)
      .map((c) => `<span class="badge">🏛 ${escapeHtml(c.name)}</span>`)
      .join("");

    return `
      <article class="card">
        <div>
          <div class="card-meta">
            <span class="badge">${escapeHtml(pub.id)}</span>
            <span class="badge badge-subject">${escapeHtml(pub.subject)}</span>
            ${pub.verified ? `<span class="badge badge-verified">✓ Verified</span>` : ""}
          </div>
          <h3>${escapeHtml(pub.title)}</h3>
          ${authorBadgeHtml(pub.author_id, pub.author)}
          <p>${escapeHtml(pub.abstract)}</p>
          <div class="card-meta" style="margin-top:8px;">${commBadges}</div>
        </div>
        <div class="card-footer">
          ${pub.file_url ? `<a class="btn btn-outline btn-sm" href="${escapeHtml(pub.file_url)}" target="_blank" rel="noopener">📎 ${escapeHtml(pub.file_name || "Download")}</a>` : `<span class="muted" style="margin:0;">No file</span>`}
          <div class="btn-group">
            ${pub.link ? `<a class="btn btn-outline btn-sm" href="${escapeHtml(pub.link)}" target="_blank" rel="noopener">Link</a>` : ""}
            <button class="btn btn-secondary btn-sm" onclick="showCitation('${pub.id}')">Cite</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

function renderIdeas() {
  const container = document.getElementById("ideasList");
  const items = dbCache.ideas.filter((i) => matchesFilter(i, ["title", "author", "body", "tag", "subject"]));
  if (!items.length) {
    container.innerHTML = `<p class="muted">No ideas pitched in this subject yet.</p>`;
    return;
  }

  container.innerHTML = items.map((idea) => `
    <article class="card">
      <div>
        <div class="card-meta">
          <span class="badge badge-subject">${escapeHtml(idea.subject)}</span>
          <span class="badge badge-pending">${escapeHtml(idea.tag)}</span>
        </div>
        <h3>${escapeHtml(idea.title)}</h3>
        ${authorBadgeHtml(idea.author_id, idea.author)}
        <p>${escapeHtml(idea.body)}</p>
      </div>
      <div class="card-footer">
        <span class="badge badge-verified">${escapeHtml(idea.status)}</span>
        ${idea.source_url ? `<a class="btn btn-outline btn-sm" href="${escapeHtml(idea.source_url)}" target="_blank" rel="noopener">Ref ↗</a>` : ""}
      </div>
    </article>
  `).join("");
}

function renderForums() {
  const container = document.getElementById("forumsList");
  const items = dbCache.threads.filter((t) => matchesFilter(t, ["title", "author", "body", "subject"]));
  if (!items.length) {
    container.innerHTML = `<p class="muted">No forum threads in this subject yet.</p>`;
    return;
  }

  container.innerHTML = items.map((t) => `
    <div class="thread-row">
      <div>
        <div class="card-meta">
          <span class="badge badge-subject">${escapeHtml(t.subject)}</span>
          <span class="muted" style="margin:0;">Started by <strong>${escapeHtml(t.author)}</strong></span>
        </div>
        <h3 style="margin:6px 0 4px;">${escapeHtml(t.title)}</h3>
        <p class="muted" style="margin:0;">${escapeHtml(t.body.slice(0, 180))}</p>
      </div>
      <button class="btn btn-secondary btn-sm" onclick="openThread('${t.id}')">
        💬 ${(t.replies || []).length} Replies
      </button>
    </div>
  `).join("");
}

function renderCommunities() {
  const container = document.getElementById("communitiesList");
  const items = dbCache.communities.filter((c) => matchesFilter(c, ["name", "owner", "description", "subject"]));
  if (!items.length) {
    container.innerHTML = `<p class="muted">No communities in this subject yet. Create one!</p>`;
    return;
  }

  container.innerHTML = items.map((comm) => {
    const count = dbCache.publications.filter((p) => (p.communities || []).includes(comm.id)).length;
    return `
      <article class="card">
        <div>
          <div class="card-meta">
            <span class="badge badge-subject">${escapeHtml(comm.subject)}</span>
            <span class="badge">Owner: ${escapeHtml(comm.owner)}</span>
          </div>
          <h3>🏛 ${escapeHtml(comm.name)}</h3>
          <p>${escapeHtml(comm.description)}</p>
        </div>
        <div class="card-footer">
          <span class="muted" style="margin:0;">${count} accepted record(s)</span>
          <button class="btn btn-secondary btn-sm" onclick="viewCommunityFeed('${comm.id}')">View Feed</button>
        </div>
      </article>
    `;
  }).join("");
}

function renderAdmin() {
  const container = document.getElementById("adminDashboard");
  if (!currentProfile?.is_admin) {
    container.innerHTML = `<p class="muted">Master Admin access required.</p>`;
    return;
  }

  const rows = dbCache.publications.map((p) => `
    <tr>
      <td><strong>${escapeHtml(p.id)}</strong></td>
      <td>${escapeHtml(p.subject)}</td>
      <td>${escapeHtml(p.title)}</td>
      <td>${escapeHtml(p.author)}</td>
      <td>${p.verified ? "✅ Verified" : "⏳ Unverified"}</td>
      <td>
        <button class="btn btn-outline btn-sm" onclick="toggleVerify('${p.id}', ${!p.verified})">${p.verified ? "Unverify" : "Verify"}</button>
        <button class="btn btn-danger btn-sm" onclick="deletePub('${p.id}')">Delete</button>
      </td>
    </tr>
  `).join("");

  container.innerHTML = `
    <table class="admin-table">
      <thead><tr><th>ID</th><th>Subject</th><th>Title</th><th>Author</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function renderCurrentTab() {
  if (activeTab === "publications") renderPublications();
  else if (activeTab === "innovations") loadInnovations(false);
  else if (activeTab === "ideas") renderIdeas();
  else if (activeTab === "forums") renderForums();
  else if (activeTab === "communities") renderCommunities();
  else if (activeTab === "admin") renderAdmin();
}

// ---------- NAVIGATION & MODALS ----------
document.getElementById("mainNav").addEventListener("click", (e) => {
  const btn = e.target.closest(".nav-btn");
  if (btn) switchTab(btn.dataset.tab);
});

document.getElementById("subjectBar").addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  activeSubject = chip.dataset.subject;
  document.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
  chip.classList.add("active");
  renderCurrentTab();
});

function switchTab(tabName) {
  activeTab = tabName;
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));
  renderCurrentTab();
}

function requireAuthAndOpen(modalId, presetType) {
  if (!currentUser) {
    openModal("authModal");
    return;
  }
  openModal(modalId, presetType);
}

function openModal(id, presetType) {
  if (id === "submitModal") {
    const select = document.getElementById("targetCommunity");
    select.innerHTML = `<option value="">None (Publish only to main Open Archive)</option>` +
      dbCache.communities.map((c) => `<option value="${c.id}">${escapeHtml(c.name)} (Owner: ${escapeHtml(c.owner)})</option>`).join("");
    if (presetType) {
      document.getElementById("entryType").value = presetType;
      toggleSubmitFields();
    }
  }
  if (id === "requestsModal") renderRequestsInbox();
  document.getElementById(id).classList.add("open");
}

function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

function toggleSubmitFields() {
  const type = document.getElementById("entryType").value;
  document.getElementById("pubOnlyFields").style.display = type === "publication" ? "block" : "none";
  document.getElementById("ideaOnlyFields").style.display = type === "idea" ? "block" : "none";
}

// ---------- FORM SUBMISSIONS TO SUPABASE ----------
async function handleUnifiedSubmit(e) {
  e.preventDefault();
  if (!currentUser || !currentProfile) return;

  const btn = document.getElementById("submitEntryBtn");
  btn.disabled = true;
  btn.textContent = "Submitting...";

  try {
    const type = document.getElementById("entryType").value;
    const subject = document.getElementById("entrySubject").value;
    const title = document.getElementById("entryTitle").value.trim();
    const body = document.getElementById("entryBody").value.trim();
    const link = document.getElementById("entryLink").value.trim();
    const authorDisplay = `${currentProfile.full_name} (@${currentProfile.username})`;

    if (type === "publication") {
      const newId = `HSH-2026-${String(dbCache.publications.length + 1).padStart(3, "0")}`;
      const fileInput = document.getElementById("entryFile");
      let fileUrl = null;
      let fileName = null;

      if (fileInput.files[0]) {
        const file = fileInput.files[0];
        fileName = file.name;
        const path = `${currentUser.id}/${Date.now()}_${file.name}`;
        const { error: upErr } = await sb.storage.from("submissions").upload(path, file);
        if (upErr) throw upErr;
        const { data: pubUrl } = sb.storage.from("submissions").getPublicUrl(path);
        fileUrl = pubUrl.publicUrl;
      }

      const { error: pubErr } = await sb.from("publications").insert({
        id: newId,
        subject,
        title,
        author: authorDisplay,
        author_id: currentUser.id,
        abstract: body,
        link,
        file_url: fileUrl,
        file_name: fileName
      });
      if (pubErr) throw pubErr;

      const commId = document.getElementById("targetCommunity").value;
      if (commId) {
        const comm = dbCache.communities.find((c) => c.id === commId);
        await sb.from("community_requests").insert({
          pub_id: newId,
          pub_title: title,
          pub_author: authorDisplay,
          community_id: comm.id,
          community_name: comm.name
        });
      }
      switchTab("publications");
    } else if (type === "idea") {
      const { error } = await sb.from("ideas").insert({
        subject,
        tag: document.getElementById("ideaTag").value,
        title,
        author: authorDisplay,
        author_id: currentUser.id,
        body,
        source_url: link || null
      });
      if (error) throw error;
      switchTab("ideas");
    } else if (type === "thread") {
      const { error } = await sb.from("threads").insert({
        subject,
        title,
        author: authorDisplay,
        author_id: currentUser.id,
        body,
        source_url: link || null
      });
      if (error) throw error;
      switchTab("forums");
    }

    e.target.reset();
    closeModal("submitModal");
    await refreshDatabase();
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Submit";
  }
}

async function handleCreateCommunity(e) {
  e.preventDefault();
  if (!currentUser || !currentProfile) return;

  const { error } = await sb.from("communities").insert({
    name: document.getElementById("commName").value.trim(),
    subject: document.getElementById("commSubject").value,
    owner: `${currentProfile.full_name} (@${currentProfile.username})`,
    owner_id: currentUser.id,
    description: document.getElementById("commDesc").value.trim()
  });
  if (error) {
    alert(error.message);
    return;
  }
  e.target.reset();
  closeModal("createCommunityModal");
  await refreshDatabase();
}

function renderRequestsInbox() {
  const container = document.getElementById("requestsList");
  const myCommIds = currentUser
    ? dbCache.communities.filter((c) => c.owner_id === currentUser.id).map((c) => c.id)
    : [];
  const pending = dbCache.requests.filter((r) => r.status === "pending" && myCommIds.includes(r.community_id));

  if (!pending.length) {
    container.innerHTML = `<p class="muted">No pending requests for communities you own.</p>`;
    return;
  }

  container.innerHTML = pending.map((req) => `
    <div class="card" style="margin-bottom:10px;">
      <div>
        <span class="badge badge-pending">Request → ${escapeHtml(req.community_name)}</span>
        <h3 style="margin-top:8px;">${escapeHtml(req.pub_title)} (${escapeHtml(req.pub_id)})</h3>
        <p class="muted">Submitted by <strong>${escapeHtml(req.pub_author)}</strong></p>
      </div>
      <div class="btn-group">
        <button class="btn btn-success btn-sm" onclick="decideRequest('${req.id}', '${req.pub_id}', '${req.community_id}', true)">Approve</button>
        <button class="btn btn-danger btn-sm" onclick="decideRequest('${req.id}', '${req.pub_id}', '${req.community_id}', false)">Decline</button>
      </div>
    </div>
  `).join("");
}

async function decideRequest(reqId, pubId, commId, approved) {
  await sb.from("community_requests").update({ status: approved ? "approved" : "declined" }).eq("id", reqId);
  if (approved) {
    const pub = dbCache.publications.find((p) => p.id === pubId);
    const updatedComms = Array.from(new Set([...(pub?.communities || []), commId]));
    await sb.from("publications").update({ communities: updatedComms }).eq("id", pubId);
  }
  await refreshDatabase();
  renderRequestsInbox();
}

async function openThread(threadId) {
  const thread = dbCache.threads.find((t) => t.id === threadId);
  if (!thread) return;
  document.getElementById("detailTitle").textContent = thread.title;
  const repliesHtml = (thread.replies || []).length
    ? thread.replies.map((r) => `<div class="card" style="margin-bottom:8px;"><strong>${escapeHtml(r.author)}</strong><p>${escapeHtml(r.text)}</p></div>`).join("")
    : `<p class="muted">No replies yet.</p>`;

  document.getElementById("detailContent").innerHTML = `
    <p style="margin-bottom:14px; white-space:pre-line;">${escapeHtml(thread.body)}</p>
    <h4 style="margin-bottom:8px;">Replies</h4>
    ${repliesHtml}
    ${currentUser ? `
      <form onsubmit="addReply(event, '${thread.id}')" style="margin-top:12px;">
        <textarea id="replyText" rows="2" required placeholder="Reply as ${escapeHtml(currentProfile.full_name)} (@${escapeHtml(currentProfile.username)})..." style="width:100%; margin-bottom:8px;"></textarea>
        <button type="submit" class="btn btn-primary btn-sm">Post Reply</button>
      </form>
    ` : `<p class="muted">Sign in to reply to this thread.</p>`}
  `;
  openModal("detailModal");
}

async function addReply(e, threadId) {
  e.preventDefault();
  const thread = dbCache.threads.find((t) => t.id === threadId);
  const nextReplies = [
    ...(thread.replies || []),
    { author: `${currentProfile.full_name} (@${currentProfile.username})`, text: document.getElementById("replyText").value.trim() }
  ];
  await sb.from("threads").update({ replies: nextReplies }).eq("id", threadId);
  await refreshDatabase();
  openThread(threadId);
}

function showCitation(pubId) {
  const pub = dbCache.publications.find((p) => p.id === pubId);
  if (!pub) return;
  const bibtex = `@misc{${pub.id.replace(/-/g, "_")},
  title={${pub.title}},
  author={${pub.author}},
  year={2026},
  howpublished={High School Hub (${pub.id})},
  url={${window.location.origin}}
}`;
  document.getElementById("detailTitle").textContent = `Cite ${pub.id}`;
  document.getElementById("detailContent").innerHTML = `<div class="bibtex-box">${escapeHtml(bibtex)}</div>`;
  openModal("detailModal");
}

function viewCommunityFeed(commId) {
  const comm = dbCache.communities.find((c) => c.id === commId);
  const pubs = dbCache.publications.filter((p) => (p.communities || []).includes(commId));
  document.getElementById("detailTitle").textContent = comm.name;
  document.getElementById("detailContent").innerHTML = `
    <p class="muted">Curated by <strong>${escapeHtml(comm.owner)}</strong> • ${escapeHtml(comm.subject)}</p>
    <p style="margin-bottom:14px;">${escapeHtml(comm.description)}</p>
    <h4 style="margin-bottom:8px;">Accepted Publications (${pubs.length})</h4>
    ${pubs.length ? pubs.map((p) => `<div class="card" style="margin-bottom:8px;"><strong>${escapeHtml(p.id)}: ${escapeHtml(p.title)}</strong><p class="muted">By ${escapeHtml(p.author)}</p></div>`).join("") : `<p class="muted">No accepted publications yet.</p>`}
  `;
  openModal("detailModal");
}

async function toggleVerify(pubId, nextVal) {
  await sb.from("publications").update({ verified: nextVal }).eq("id", pubId);
  await refreshDatabase();
}

async function deletePub(pubId) {
  await sb.from("publications").delete().eq("id", pubId);
  await refreshDatabase();
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Boot
(async () => {
  await initAuth();
  renderAuthNav();
  await refreshDatabase();
})();
