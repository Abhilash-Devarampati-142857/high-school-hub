const STORAGE_KEY = "hsh_platform_v1";

const DEFAULT_DATA = {
  publications: [
    {
      id: "HSH-2026-001",
      subject: "Math",
      title: "Modular Periodicity in Coupled Linear Recurrence Sequences",
      author: "V. A. Devarampati",
      abstract: "We characterize period lengths of paired integer sequences modulo prime powers and verify bounds computationally.",
      link: "https://github.com",
      fileName: "modular_sequences_preprint.pdf",
      verified: true,
      communities: ["comm-1"],
      date: "2026-12-12"
    },
    {
      id: "HSH-2026-002",
      subject: "Robotics",
      title: "Low-Cost 2D LiDAR + IMU Sensor Fusion for Indoor Autonomous Rovers",
      author: "R. Nair & K. Chen",
      abstract: "An open-hardware ROS2 navigation stack running on a $45 single-board computer with sub-8cm drift.",
      link: "https://github.com",
      fileName: "lidar_rover_build.zip",
      verified: true,
      communities: ["comm-2"],
      date: "2026-12-13"
    },
    {
      id: "HSH-2026-003",
      subject: "AI & Tech",
      title: "Tiny Symbolic Regression Transformers for Differential Equations",
      author: "S. Kulkarni",
      abstract: "Comparing 4M-parameter encoder-decoder models against genetic programming on classic ODE benchmarks.",
      link: "https://github.com",
      fileName: "symbolic_ode_paper.pdf",
      verified: false,
      communities: [],
      date: "2026-12-14"
    }
  ],
  ideas: [
    {
      id: "IDEA-101",
      subject: "Biology",
      tag: "Looking for Co-Authors",
      title: "Open Dataset of Local Pond Microbiome Microscopy + Vision Classifier",
      author: "M. Alvarez",
      body: "I have 600 labeled smartphone-microscope slides and need someone comfortable with PyTorch image segmentation to co-author a benchmark note.",
      status: "Open",
      date: "2026-12-14"
    },
    {
      id: "IDEA-102",
      subject: "Physics",
      tag: "Open Problem Pitch",
      title: "Acoustic Levitation Standing-Wave Stability with 3D-Printed Transducer Arrays",
      author: "D. Okafor",
      body: "Looking for feedback on phase-delay drift when using cheap 40kHz ultrasonic transducers driven by an ESP32.",
      status: "Open",
      date: "2026-12-13"
    }
  ],
  threads: [
    {
      id: "THR-201",
      subject: "AI & Tech",
      title: "Best free GPU workflows for high school ML preprints in 2026?",
      author: "T. Lin",
      body: "Between Colab free tier, Kaggle 30hr/week, and Lightning Studios, what are people using to train small models without hitting timeouts?",
      replies: [
        { author: "S. Kulkarni", text: "Kaggle + saving checkpoints to Hugging Face Hub every 10 epochs has been the most reliable setup for me." }
      ],
      date: "2026-12-14"
    },
    {
      id: "THR-202",
      subject: "Chemistry",
      title: "Simulating reaction kinetics cleanly in Python without heavy commercial suites",
      author: "P. Sharma",
      body: "Sharing a lightweight SciPy `solve_ivp` template for multi-step catalysis rate laws—happy to review anyone's ODE system.",
      replies: [],
      date: "2026-12-12"
    }
  ],
  communities: [
    {
      id: "comm-1",
      name: "Applied Math & Proof Pod",
      subject: "Math",
      owner: "V. A. Devarampati",
      description: "Curated preprints, computational experiments, and expository notes in pure and applied mathematics."
    },
    {
      id: "comm-2",
      name: "Open Robotics & Embedded Systems",
      subject: "Robotics",
      owner: "R. Nair",
      description: "Reproducible hardware builds, CAD files, firmware, and control theory papers."
    }
  ],
  communityRequests: [
    {
      id: "REQ-01",
      pubId: "HSA-2026-003",
      pubTitle: "Tiny Symbolic Regression Transformers for Differential Equations",
      pubAuthor: "S. Kulkarni",
      communityId: "comm-1",
      communityName: "Applied Math & Proof Pod",
      status: "pending"
    }
  ]
};

let state = loadState();
let activeTab = "publications";
let activeSubject = "All";

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : structuredClone(DEFAULT_DATA);
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function resetDemoData() {
  state = structuredClone(DEFAULT_DATA);
  saveState();
  renderAll();
}

// Navigation & Subject Filtering
document.getElementById("mainNav").addEventListener("click", (e) => {
  const btn = e.target.closest(".nav-btn");
  if (!btn) return;
  switchTab(btn.dataset.tab);
});

document.getElementById("subjectBar").addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  activeSubject = chip.dataset.subject;
  document.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
  chip.classList.add("active");
  renderAll();
});

function switchTab(tabName) {
  activeTab = tabName;
  document.querySelectorAll(".nav-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-panel").forEach((p) => {
    p.classList.toggle("active", p.id === `tab-${tabName}`);
  });
  renderAll();
}

function matchesFilter(item, fields) {
  const q = document.getElementById("globalSearch").value.trim().toLowerCase();
  const subjectOk = activeSubject === "All" || item.subject === activeSubject;
  if (!subjectOk) return false;
  if (!q) return true;
  return fields.some((f) => String(item[f] || "").toLowerCase().includes(q));
}

// Render Functions
function renderPublications() {
  const container = document.getElementById("publicationsList");
  const sortMode = document.getElementById("sortSelect").value;
  let items = state.publications.filter((p) =>
    matchesFilter(p, ["id", "title", "author", "abstract", "subject"])
  );

  if (sortMode === "featured") {
    items = [...items].sort((a, b) => Number(b.verified) - Number(a.verified));
  }

  if (!items.length) {
    container.innerHTML = `<p class="muted">No publications match this filter yet.</p>`;
    return;
  }

  container.innerHTML = items.map((pub) => {
    const commBadges = pub.communities
      .map((cid) => state.communities.find((c) => c.id === cid))
      .filter(Boolean)
      .map((c) => `<span class="badge">🏛 ${c.name}</span>`)
      .join("");

    return `
      <article class="card">
        <div>
          <div class="card-meta">
            <span class="badge">${pub.id}</span>
            <span class="badge badge-subject">${pub.subject}</span>
            ${pub.verified ? `<span class="badge badge-verified">✓ Verified</span>` : ""}
          </div>
          <h3>${pub.title}</h3>
          <p class="muted">By <strong>${pub.author}</strong> • ${pub.date}</p>
          <p>${pub.abstract}</p>
          <div class="card-meta" style="margin-top:10px;">${commBadges}</div>
        </div>
        <div class="card-footer">
          <span class="muted" style="margin:0;">📎 ${pub.fileName || "No file"}</span>
          <div class="btn-group">
            ${pub.link ? `<a class="btn btn-outline btn-sm" href="${pub.link}" target="_blank" rel="noopener">Code/Link</a>` : ""}
            <button class="btn btn-secondary btn-sm" onclick="showCitation('${pub.id}')">Cite</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

function renderIdeas() {
  const container = document.getElementById("ideasList");
  const items = state.ideas.filter((i) =>
    matchesFilter(i, ["title", "author", "body", "tag", "subject"])
  );

  if (!items.length) {
    container.innerHTML = `<p class="muted">No ideas posted in this subject yet.</p>`;
    return;
  }

  container.innerHTML = items.map((idea) => `
    <article class="card">
      <div>
        <div class="card-meta">
          <span class="badge badge-subject">${idea.subject}</span>
          <span class="badge badge-pending">${idea.tag}</span>
        </div>
        <h3>${idea.title}</h3>
        <p class="muted">Posted by <strong>${idea.author}</strong> • ${idea.date}</p>
        <p>${idea.body}</p>
      </div>
      <div class="card-footer">
        <span class="badge badge-verified">${idea.status}</span>
        <button class="btn btn-secondary btn-sm" onclick="discussIdea('${idea.id}')">Open Discussion →</button>
      </div>
    </article>
  `).join("");
}

function renderForums() {
  const container = document.getElementById("forumsList");
  const items = state.threads.filter((t) =>
    matchesFilter(t, ["title", "author", "body", "subject"])
  );

  if (!items.length) {
    container.innerHTML = `<p class="muted">No forum threads in this subject yet.</p>`;
    return;
  }

  container.innerHTML = items.map((t) => `
    <div class="thread-row">
      <div>
        <div class="card-meta">
          <span class="badge badge-subject">${t.subject}</span>
          <span class="muted" style="margin:0;">Started by <strong>${t.author}</strong> • ${t.date}</span>
        </div>
        <h3 style="margin:6px 0 4px;">${t.title}</h3>
        <p class="muted" style="margin:0;">${t.body}</p>
      </div>
      <button class="btn btn-secondary btn-sm" onclick="openThread('${t.id}')">
        💬 ${t.replies.length} Replies
      </button>
    </div>
  `).join("");
}

function renderCommunities() {
  const container = document.getElementById("communitiesList");
  const items = state.communities.filter((c) =>
    matchesFilter(c, ["name", "owner", "description", "subject"])
  );

  container.innerHTML = items.map((comm) => {
    const memberPubs = state.publications.filter((p) => p.communities.includes(comm.id));
    return `
      <article class="card">
        <div>
          <div class="card-meta">
            <span class="badge badge-subject">${comm.subject}</span>
            <span class="badge">Owner: ${comm.owner}</span>
          </div>
          <h3>🏛 ${comm.name}</h3>
          <p>${comm.description}</p>
        </div>
        <div class="card-footer">
          <span class="muted" style="margin:0;">${memberPubs.length} accepted record(s)</span>
          <button class="btn btn-secondary btn-sm" onclick="viewCommunityFeed('${comm.id}')">View Feed</button>
        </div>
      </article>
    `;
  }).join("");

  const pending = state.communityRequests.filter((r) => r.status === "pending");
  document.getElementById("pendingBadge").textContent = pending.length;
  document.getElementById("inboxCount").textContent = pending.length;
}

function renderAdmin() {
  const container = document.getElementById("adminDashboard");
  const pubRows = state.publications.map((p) => `
    <tr>
      <td><strong>${p.id}</strong></td>
      <td>${p.subject}</td>
      <td>${p.title}</td>
      <td>${p.author}</td>
      <td>${p.verified ? "✅ Verified" : "⏳ Unverified"}</td>
      <td>
        <button class="btn btn-outline btn-sm" onclick="toggleVerify('${p.id}')">
          ${p.verified ? "Unverify" : "Verify"}
        </button>
        <button class="btn btn-danger btn-sm" onclick="deletePub('${p.id}')">Delete</button>
      </td>
    </tr>
  `).join("");

  container.innerHTML = `
    <h3 style="margin-bottom:10px;">All Archive Publications (${state.publications.length})</h3>
    <table class="admin-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Subject</th>
          <th>Title</th>
          <th>Author</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>${pubRows}</tbody>
    </table>
  `;
}

function renderAll() {
  renderPublications();
  renderIdeas();
  renderForums();
  renderCommunities();
  renderAdmin();
}

// Modals & Actions
function openModal(id, presetType) {
  if (id === "submitModal") {
    const select = document.getElementById("targetCommunity");
    select.innerHTML = `<option value="">None (Publish only to main Open Archive)</option>` +
      state.communities.map((c) => `<option value="${c.id}">${c.name} (Owner: ${c.owner})</option>`).join("");
    if (presetType) {
      document.getElementById("entryType").value = presetType;
      toggleSubmitFields();
    }
  }
  if (id === "requestsModal") {
    renderRequestsInbox();
  }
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

function handleUnifiedSubmit(e) {
  e.preventDefault();
  const type = document.getElementById("entryType").value;
  const subject = document.getElementById("entrySubject").value;
  const title = document.getElementById("entryTitle").value.trim();
  const author = document.getElementById("entryAuthor").value.trim();
  const body = document.getElementById("entryBody").value.trim();
  const today = new Date().toISOString().slice(0, 10);

  if (type === "publication") {
    const newId = `HSA-2026-${String(state.publications.length + 1).padStart(3, "0")}`;
    const fileInput = document.getElementById("entryFile");
    const fileName = fileInput.files[0] ? fileInput.files[0].name : "attachment.pdf";
    const link = document.getElementById("entryLink").value.trim();
    const commId = document.getElementById("targetCommunity").value;

    state.publications.unshift({
      id: newId,
      subject,
      title,
      author,
      abstract: body,
      link,
      fileName,
      verified: false,
      communities: [],
      date: today
    });

    if (commId) {
      const comm = state.communities.find((c) => c.id === commId);
      state.communityRequests.unshift({
        id: `REQ-${Date.now()}`,
        pubId: newId,
        pubTitle: title,
        pubAuthor: author,
        communityId: comm.id,
        communityName: comm.name,
        status: "pending"
      });
    }
    switchTab("publications");
  } else if (type === "idea") {
    state.ideas.unshift({
      id: `IDEA-${Date.now()}`,
      subject,
      tag: document.getElementById("ideaTag").value,
      title,
      author,
      body,
      status: "Open",
      date: today
    });
    switchTab("ideas");
  } else if (type === "thread") {
    state.threads.unshift({
      id: `THR-${Date.now()}`,
      subject,
      title,
      author,
      body,
      replies: [],
      date: today
    });
    switchTab("forums");
  }

  e.target.reset();
  saveState();
  closeModal("submitModal");
  renderAll();
}

function renderRequestsInbox() {
  const container = document.getElementById("requestsList");
  const pending = state.communityRequests.filter((r) => r.status === "pending");

  if (!pending.length) {
    container.innerHTML = `<p class="muted">No pending community inclusion requests right now.</p>`;
    return;
  }

  container.innerHTML = pending.map((req) => `
    <div class="card" style="margin-bottom:10px;">
      <div>
        <span class="badge badge-pending">Request → ${req.communityName}</span>
        <h3 style="margin-top:8px;">${req.pubTitle} (${req.pubId})</h3>
        <p class="muted">Submitted by <strong>${req.pubAuthor}</strong></p>
      </div>
      <div class="btn-group">
        <button class="btn btn-success btn-sm" onclick="decideRequest('${req.id}', true)">Approve into Community</button>
        <button class="btn btn-danger btn-sm" onclick="decideRequest('${req.id}', false)">Decline</button>
      </div>
    </div>
  `).join("");
}

function decideRequest(reqId, approved) {
  const req = state.communityRequests.find((r) => r.id === reqId);
  if (!req) return;
  req.status = approved ? "approved" : "declined";
  if (approved) {
    const pub = state.publications.find((p) => p.id === req.pubId);
    if (pub && !pub.communities.includes(req.communityId)) {
      pub.communities.push(req.communityId);
    }
  }
  saveState();
  renderRequestsInbox();
  renderAll();
}

function handleCreateCommunity(e) {
  e.preventDefault();
  state.communities.push({
    id: `comm-${Date.now()}`,
    name: document.getElementById("commName").value.trim(),
    subject: document.getElementById("commSubject").value,
    owner: document.getElementById("commOwner").value.trim(),
    description: document.getElementById("commDesc").value.trim()
  });
  e.target.reset();
  saveState();
  closeModal("createCommunityModal");
  renderAll();
}

function showCitation(pubId) {
  const pub = state.publications.find((p) => p.id === pubId);
  if (!pub) return;
  const bibtex = `@misc{${pub.id.replace(/-/g, "_")},
  title={${pub.title}},
  author={${pub.author}},
  year={2026},
  howpublished={High School Archive (${pub.id})},
  url={https://highschoolarchive.pages.dev}
}`;
  document.getElementById("detailTitle").textContent = `Cite ${pub.id}`;
  document.getElementById("detailContent").innerHTML = `
    <p class="muted">BibTeX Citation:</p>
    <div class="bibtex-box">${bibtex}</div>
  `;
  openModal("detailModal");
}

function openThread(threadId) {
  const thread = state.threads.find((t) => t.id === threadId);
  if (!thread) return;
  document.getElementById("detailTitle").textContent = thread.title;
  const repliesHtml = thread.replies.length
    ? thread.replies.map((r) => `<div class="card" style="margin-bottom:8px;"><strong>${r.author}</strong><p>${r.text}</p></div>`).join("")
    : `<p class="muted">No replies yet. Start the discussion below.</p>`;

  document.getElementById("detailContent").innerHTML = `
    <p style="margin-bottom:14px;">${thread.body}</p>
    <h4 style="margin-bottom:8px;">Replies</h4>
    ${repliesHtml}
    <form onsubmit="addReply(event, '${thread.id}')" style="margin-top:12px;">
      <input type="text" id="replyAuthor" required placeholder="Your name / handle" style="width:100%; margin-bottom:8px;" />
      <textarea id="replyText" rows="2" required placeholder="Write a reply..." style="width:100%; margin-bottom:8px;"></textarea>
      <button type="submit" class="btn btn-primary btn-sm">Post Reply</button>
    </form>
  `;
  openModal("detailModal");
}

function addReply(e, threadId) {
  e.preventDefault();
  const thread = state.threads.find((t) => t.id === threadId);
  thread.replies.push({
    author: document.getElementById("replyAuthor").value.trim(),
    text: document.getElementById("replyText").value.trim()
  });
  saveState();
  openThread(threadId);
  renderForums();
}

function discussIdea(ideaId) {
  const idea = state.ideas.find((i) => i.id === ideaId);
  if (!idea) return;
  let thread = state.threads.find((t) => t.title.includes(idea.title));
  if (!thread) {
    thread = {
      id: `THR-${Date.now()}`,
      subject: idea.subject,
      title: `[Idea Discussion] ${idea.title}`,
      author: idea.author,
      body: idea.body,
      replies: [],
      date: idea.date
    };
    state.threads.unshift(thread);
    saveState();
  }
  switchTab("forums");
  openThread(thread.id);
}

function viewCommunityFeed(commId) {
  const comm = state.communities.find((c) => c.id === commId);
  const pubs = state.publications.filter((p) => p.communities.includes(commId));
  document.getElementById("detailTitle").textContent = comm.name;
  document.getElementById("detailContent").innerHTML = `
    <p class="muted">Curated by <strong>${comm.owner}</strong> • ${comm.subject}</p>
    <p style="margin-bottom:14px;">${comm.description}</p>
    <h4 style="margin-bottom:8px;">Accepted Publications (${pubs.length})</h4>
    ${pubs.length ? pubs.map((p) => `<div class="card" style="margin-bottom:8px;"><strong>${p.id}: ${p.title}</strong><p class="muted">By ${p.author}</p></div>`).join("") : `<p class="muted">No accepted publications yet.</p>`}
  `;
  openModal("detailModal");
}

// Master Admin Actions
function toggleVerify(pubId) {
  const pub = state.publications.find((p) => p.id === pubId);
  if (pub) pub.verified = !pub.verified;
  saveState();
  renderAll();
}

function deletePub(pubId) {
  state.publications = state.publications.filter((p) => p.id !== pubId);
  saveState();
  renderAll();
}

// Init
renderAll();
