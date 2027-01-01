import assert from "node:assert/strict";
import test from "node:test";
import { classifyEmail, formatEmailDate } from "./emailClassifier.js";

test("classifies Google security alert as high-priority Security", () => {
  const result = classifyEmail({
    sender: "Google",
    senderEmail: "no-reply@accounts.google.com",
    subject: "Security alert",
    body: "You allowed access to some of your Google Account data.",
  });

  assert.equal(result.category, "Security");
  assert.equal(result.type, "Security Alert");
  assert.equal(result.priority, "High");
});

test("classifies GitHub OAuth notice as OAuth Alert", () => {
  const result = classifyEmail({
    sender: "GitHub",
    senderEmail: "noreply@github.com",
    subject: "[GitHub] A third-party OAuth application has been added",
    body: "A third-party OAuth application was recently authorized to access your account.",
  });

  assert.equal(result.category, "Security");
  assert.equal(result.type, "OAuth Alert");
  assert.equal(result.priority, "High");
});

test("classifies GitHub Copilot PR notification as high-priority Work", () => {
  const result = classifyEmail({
    sender: "Copilot",
    senderEmail: "notifications@github.com",
    subject: "Re: [repo] Add homepage (PR #2)",
    body: "@Copilot commented on this pull request.",
  });

  assert.equal(result.category, "Work");
  assert.equal(result.type, "Code Review / PR");
  assert.equal(result.priority, "High");
});

test("classifies LinkedIn Job Alert correctly despite resume boilerplate", () => {
  const result = classifyEmail({
    sender: "LinkedIn Job Alerts",
    senderEmail: "jobalerts-noreply@linkedin.com",
    subject: "UI Developer at Barclays",
    body: "Barclays is hiring for a UI Developer role. Apply with resume & profile.",
  });

  assert.equal(result.category, "Work");
  assert.equal(result.type, "Job Alert");
  assert.equal(result.priority, "Normal");
});

test("classifies promotional course discounts as low-priority Other", () => {
  const result = classifyEmail({
    sender: "GeeksforGeeks",
    senderEmail: "no-reply@geeksforgeeks.org",
    subject: "Your six-month plan, at 30% off",
    body: "30% off on all courses.",
  });

  assert.equal(result.category, "Other");
  assert.equal(result.type, "Promotion");
  assert.equal(result.priority, "Low");
});

test("classifies personal messages and hobbies as Personal", () => {
  const hobby = classifyEmail({
    sender: "Chess.com",
    senderEmail: "streaks@chess.com",
    subject: "You are on a 2 Day Streak!",
    body: "Keep it going with a quick game or Puzzle.",
  });
  const friendly = classifyEmail({
    sender: "Alex",
    senderEmail: "alex.friend@gmail.com",
    subject: "Weekend plans",
    body: "Hey, want to catch up on Saturday?",
  });
  const directFallback = classifyEmail({
    sender: "Priya",
    senderEmail: "priya.n@gmail.com",
    subject: "Checking in",
    body: "Let me know when you are free for a call.",
  });

  assert.equal(hobby.category, "Personal");
  assert.equal(hobby.type, "Gaming / Hobby");
  assert.equal(friendly.category, "Personal");
  assert.equal(friendly.type, "Personal");
  assert.equal(friendly.priority, "Normal");
  assert.equal(directFallback.category, "Personal");
  assert.equal(directFallback.type, "Direct Message");
  assert.equal(directFallback.priority, "Normal");
});

test("handles empty body with fallback summary and validates invalid dates", () => {
  const result = classifyEmail({
    sender: "hirist.com",
    senderEmail: "info@hirist.com",
    subject: "10+ Top Tech Jobs Curated for You",
    body: "",
  });

  assert.match(result.summary, /Job Alert from hirist\.com/);
  assert.equal(formatEmailDate("not-a-date"), "not-a-date");
  assert.equal(formatEmailDate(""), "Unknown date");
});
