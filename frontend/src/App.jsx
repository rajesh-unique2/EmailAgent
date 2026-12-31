import { useEffect, useMemo, useState } from "react";
import "./App.css";
import liveInboxSnapshot from "./data/liveEmails.json";
import {
  CATEGORIES,
  CATEGORY_COLORS,
  classifyEmail,
  formatEmailDate,
} from "./utils/emailClassifier";

const STORAGE_KEY = "mail-assistant-custom-emails-v1";

const CATEGORY_META = {
  Security: {
    label: "Security Alerts",
    description: "OAuth grants & account warnings",
    cardClass: "security",
  },
  Work: {
    label: "Work Emails",
    description: "Jobs, PR reviews, quizzes & internships",
    cardClass: "work",
  },
  Personal: {
    label: "Personal Emails",
    description: "Direct messages, hobbies & social",
    cardClass: "personal",
  },
  Other: {
    label: "Other Emails",
    description: "Promotions, newsletters & digests",
    cardClass: "other",
  },
};

function loadCustomEmails() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseUploadedEmailText(rawText, filename) {
  const lines = rawText.split(/\r?\n/);
  let from = "";
  let subject = filename.replace(/\.(eml|txt)$/i, "");
  let bodyStart = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() === "") {
      bodyStart = i + 1;
      break;
    }
    const fromMatch = line.match(/^From:\s*(.+)$/i);
    const subjMatch = line.match(/^Subject:\s*(.+)$/i);
    if (fromMatch) from = fromMatch[1].trim();
    if (subjMatch) subject = subjMatch[1].trim();
  }

  const emailMatch = from.match(/^(.*?)\s*<([^>]+)>$/);
  const sender = emailMatch
    ? emailMatch[1].replace(/^"|"$/g, "").trim() || emailMatch[2].trim()
    : from || "Imported Email";
  const senderEmail = emailMatch ? emailMatch[2].trim() : "";
  const body = (bodyStart > 0 ? lines.slice(bodyStart).join(" ") : rawText)
    .replace(/\s+/g, " ")
    .trim();

  return { sender, senderEmail, subject, body };
}

function App() {
  const [customEmails, setCustomEmails] = useState(loadCustomEmails);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedPriority, setSelectedPriority] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [isClassifierOpen, setIsClassifierOpen] = useState(false);
  const [draftInput, setDraftInput] = useState({
    sender: "",
    senderEmail: "",
    subject: "",
    body: "",
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customEmails));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [customEmails]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSelectedEmail(null);
        setIsClassifierOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const classifiedEmails = useMemo(() => {
    const rawList = [...customEmails, ...liveInboxSnapshot.emails];
    return rawList.map((email) => ({
      ...classifyEmail(email),
      formattedDate: formatEmailDate(email.date),
    }));
  }, [customEmails]);

  const filteredEmails = useMemo(() => {
    const query = search.trim().toLowerCase();
    return classifiedEmails.filter((email) => {
      const matchesCategory =
        selectedCategory === "All" || email.category === selectedCategory;
      const matchesPriority =
        selectedPriority === "All" || email.priority === selectedPriority;
      const matchesSearch =
        !query ||
        email.sender.toLowerCase().includes(query) ||
        (email.senderEmail || "").toLowerCase().includes(query) ||
        email.subject.toLowerCase().includes(query) ||
        email.type.toLowerCase().includes(query) ||
        email.category.toLowerCase().includes(query) ||
        email.summary.toLowerCase().includes(query);

      return matchesCategory && matchesPriority && matchesSearch;
    });
  }, [classifiedEmails, selectedCategory, selectedPriority, search]);

  const counts = useMemo(() => {
    return CATEGORIES.reduce((acc, category) => {
      acc[category] = classifiedEmails.filter((e) => e.category === category).length;
      return acc;
    }, {});
  }, [classifiedEmails]);

  const syncedDateLabel = formatEmailDate(liveInboxSnapshot.syncedAt);

  function handleCategoryCardClick(category) {
    setSelectedCategory((prev) => (prev === category ? "All" : category));
  }

  function handleResetView() {
    setSearch("");
    setSelectedCategory("All");
    setSelectedPriority("All");
    setSelectedEmail(null);
  }

  function handleClassifySubmit(event) {
    event.preventDefault();
    if (!draftInput.subject.trim() && !draftInput.body.trim()) return;

    const newEmail = {
      id: `live-${Date.now()}`,
      mailbox: "Live Input",
      sender: draftInput.sender.trim() || "Unknown Sender",
      senderEmail: draftInput.senderEmail.trim(),
      subject: draftInput.subject.trim() || "(No subject)",
      date: new Date().toISOString(),
      timestamp: Date.now(),
      body: draftInput.body.trim(),
      isCustom: true,
    };

    setCustomEmails((prev) => [newEmail, ...prev]);
    setDraftInput({ sender: "", senderEmail: "", subject: "", body: "" });
    setIsClassifierOpen(false);
    setSelectedEmail({
      ...classifyEmail(newEmail),
      formattedDate: formatEmailDate(newEmail.date),
    });
  }

  async function handleFileUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseUploadedEmailText(text, file.name);
    setDraftInput({
      sender: parsed.sender,
      senderEmail: parsed.senderEmail,
      subject: parsed.subject,
      body: parsed.body,
    });
    event.target.value = "";
  }

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <h1>Mail Assistant</h1>
          <p>Real-Time AI Email Classifier · Live Gmail Inbox</p>
        </div>

        <div className="connection">
          <span className="connection-dot" />
          {liveInboxSnapshot.account} · Synced {syncedDateLabel}
        </div>
      </header>

      <main className="dashboard">
        <section className="welcome">
          <div>
            <h2>Email Dashboard</h2>
            <p>
              Showing {classifiedEmails.length} real emails synced from Gmail and
              classified dynamically.
            </p>
          </div>

          <div className="action-buttons">
            <button
              className="classify-button"
              onClick={() => setIsClassifierOpen(true)}
            >
              + Classify Email
            </button>

            {customEmails.length > 0 && (
              <button
                className="clear-custom-button"
                onClick={() => setCustomEmails([])}
              >
                Clear Added ({customEmails.length})
              </button>
            )}

            <button className="refresh-button" onClick={handleResetView}>
              ↻ Reset View
            </button>
          </div>
        </section>

        <section className="statistics">
          {CATEGORIES.map((category) => {
            const meta = CATEGORY_META[category];
            const isActive = selectedCategory === category;
            return (
              <button
                key={category}
                className={`stat-card ${meta.cardClass} ${isActive ? "active" : ""}`}
                onClick={() => handleCategoryCardClick(category)}
              >
                <span>{meta.label}</span>
                <strong>{counts[category] || 0}</strong>
                <small>{meta.description}</small>
              </button>
            );
          })}
        </section>

        <section className="email-section">
          <div className="email-heading">
            <div>
              <h2>Recent Emails</h2>
              <p>Classified in real time from sender, subject & content signals</p>
            </div>

            <span className="email-count">
              {filteredEmails.length} {filteredEmails.length === 1 ? "Email" : "Emails"}
            </span>
          </div>

          <div className="filters">
            <input
              type="text"
              placeholder="Search sender, subject, category, type or summary..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              aria-label="Filter by category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by priority"
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
            >
              <option value="All">All Priorities</option>
              <option value="High">High Priority</option>
              <option value="Normal">Normal Priority</option>
              <option value="Low">Low Priority</option>
            </select>
          </div>

          <div className="email-list">
            {filteredEmails.map((email) => (
              <article
                className="email-card"
                key={email.id}
                onClick={() => setSelectedEmail(email)}
              >
                <div
                  className="email-indicator"
                  style={{
                    backgroundColor: CATEGORY_COLORS[email.category],
                  }}
                />

                <div className="email-content">
                  <div className="email-top">
                    <h3>{email.sender}</h3>
                    <span className="email-date">{email.formattedDate}</span>
                  </div>

                  <h4>{email.subject}</h4>
                  <p>{email.summary}</p>

                  <div className="email-tags">
                    <span
                      className="category-tag"
                      style={{
                        backgroundColor: CATEGORY_COLORS[email.category],
                      }}
                    >
                      {email.category}
                    </span>

                    <span className="type-tag">{email.type}</span>

                    <span className="mailbox-tag">{email.mailbox}</span>

                    {email.priority === "High" && (
                      <span className="priority-tag">High Priority</span>
                    )}
                  </div>
                </div>
              </article>
            ))}

            {filteredEmails.length === 0 && (
              <div className="empty-state">
                <h3>No emails found</h3>
                <p>Try clearing your search or category filter.</p>
              </div>
            )}
          </div>
        </section>

        {selectedEmail && (
          <div
            className="modal-overlay"
            onClick={() => setSelectedEmail(null)}
          >
            <div
              className="email-modal"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="close-button"
                aria-label="Close email details"
                onClick={() => setSelectedEmail(null)}
              >
                ✕
              </button>

              <h2>{selectedEmail.subject}</h2>
              <p>
                <strong>From:</strong> {selectedEmail.sender}
                {selectedEmail.senderEmail ? ` <${selectedEmail.senderEmail}>` : ""}
              </p>
              <p>
                <strong>Date:</strong> {selectedEmail.date}
              </p>
              <p>
                <strong>Mailbox:</strong> {selectedEmail.mailbox}
              </p>
              <p>
                <strong>Category:</strong> {selectedEmail.category} ·{" "}
                <strong>Type:</strong> {selectedEmail.type} ·{" "}
                <strong>Priority:</strong> {selectedEmail.priority}
              </p>
              <p>
                <strong>Matched Signals:</strong>{" "}
                {selectedEmail.reasons.join(", ")}
              </p>
              <div className="modal-body-box">
                {selectedEmail.body || selectedEmail.summary}
              </div>
            </div>
          </div>
        )}

        {isClassifierOpen && (
          <div
            className="modal-overlay"
            onClick={() => setIsClassifierOpen(false)}
          >
            <div
              className="email-modal"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="close-button"
                aria-label="Close classifier modal"
                onClick={() => setIsClassifierOpen(false)}
              >
                ✕
              </button>

              <h2>Classify Live Email</h2>
              <p>
                Paste email details or import an `.eml`/`.txt` file to classify it
                immediately.
              </p>

              <form className="classifier-form" onSubmit={handleClassifySubmit}>
                <label className="file-upload-label">
                  Import `.eml` / `.txt` file:
                  <input
                    type="file"
                    accept=".eml,.txt"
                    onChange={handleFileUpload}
                  />
                </label>

                <input
                  type="text"
                  placeholder="Sender Name (e.g. HR Team)"
                  value={draftInput.sender}
                  onChange={(e) =>
                    setDraftInput((prev) => ({ ...prev, sender: e.target.value }))
                  }
                />

                <input
                  type="email"
                  placeholder="Sender Email (optional)"
                  value={draftInput.senderEmail}
                  onChange={(e) =>
                    setDraftInput((prev) => ({
                      ...prev,
                      senderEmail: e.target.value,
                    }))
                  }
                />

                <input
                  type="text"
                  placeholder="Email Subject"
                  value={draftInput.subject}
                  onChange={(e) =>
                    setDraftInput((prev) => ({ ...prev, subject: e.target.value }))
                  }
                  required
                />

                <textarea
                  rows={4}
                  placeholder="Email body text..."
                  value={draftInput.body}
                  onChange={(e) =>
                    setDraftInput((prev) => ({ ...prev, body: e.target.value }))
                  }
                />

                <button type="submit" className="classify-submit-button">
                  Classify & Add to Dashboard
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      <footer>
        <p>Mail Assistant · Personal AI Email Automation</p>
      </footer>
    </div>
  );
}

export default App;
