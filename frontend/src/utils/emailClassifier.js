export const CATEGORY_COLORS = {
  Security: '#C62828',
  Work: '#008000',
  Personal: '#0000FF',
  Other: '#6A1B9A',
};

export const CATEGORIES = ['Security', 'Work', 'Personal', 'Other'];

const SECURITY_SENDERS = ['accounts.google.com', 'security@', 'account-security'];
const CODE_REVIEW_SENDERS = ['notifications@github.com'];
const JOB_ALERT_SENDERS = [
  'jobalerts-noreply@linkedin.com',
  'hirist.com',
  'jobfeed.hirist.com',
  'resumenc@naukri.com',
];
const PERSONAL_COMMUNITY_SENDERS = ['chess.com', 'redditmail.com'];
const PROMO_SENDERS = [
  'alison.com',
  'll-aisolutions.com',
  'internshipstudio.com',
  'geeksforgeeks.org',
  'educative.io',
  'crunchyroll.com',
  'mail.adobe.com',
  'em.linkedin.com',
  'info@naukri.com',
  'informationnc@naukri.com',
  'engagenc@naukri.com',
  'aws-marketing-email-replies@amazon.com',
];
const NEWSLETTER_SENDERS = [
  'newsletters-noreply@linkedin.com',
  'send.zapier.com',
  'quora.com',
  'updates.share.market',
];

function containsAny(text, keywords) {
  return keywords.filter((kw) => text.includes(kw));
}

function buildSummary(email, fallbackType) {
  const raw = (email.body || '').trim();
  if (!raw) {
    return `${fallbackType} from ${email.sender || 'sender'}: "${email.subject}".`;
  }
  const cleaned = raw
    .replace(/^\[image:[^\]]+\]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= 155) return cleaned;
  return `${cleaned.slice(0, 152).trim()}...`;
}

export function classifyEmail(email) {
  const sender = (email.sender || '').toLowerCase();
  const senderEmail = (email.senderEmail || '').toLowerCase();
  const subject = (email.subject || '').toLowerCase();
  const body = (email.body || '').toLowerCase();
  const combined = `${sender} ${senderEmail} ${subject} ${body}`;

  // 1. Security & OAuth / Account Access Alerts
  const securityHits = containsAny(combined, [
    'security alert',
    'third-party oauth',
    'authorized to access your account',
    'allowed antigravity for gmail access',
    'verification code',
    'one-time password',
    'suspicious sign-in',
    'password reset',
    'two-factor',
    '2fa',
  ]);
  if (
    securityHits.length > 0 ||
    SECURITY_SENDERS.some((s) => senderEmail.includes(s))
  ) {
    const type = combined.includes('oauth') ? 'OAuth Alert' : 'Security Alert';
    const summary = buildSummary(email, type);
    return {
      ...email,
      category: 'Security',
      type,
      priority: 'High',
      summary,
      reasons: securityHits.length > 0 ? securityHits : [`Sender match: ${senderEmail}`],
    };
  }

  // 2. High-Priority Career / Engineering Work (Interviews, Assessments, PR Reviews)
  const urgentWorkHits = containsAny(combined, [
    'interview invitation',
    'shortlisted',
    'online assessment',
    'technical assessment',
    'coding test',
    'offer letter',
    'pull request',
    'review this pull request',
  ]);
  if (
    urgentWorkHits.length > 0 ||
    CODE_REVIEW_SENDERS.some((s) => senderEmail.includes(s))
  ) {
    let type = 'Work Update';
    if (combined.includes('pull request') || CODE_REVIEW_SENDERS.some((s) => senderEmail.includes(s))) {
      type = 'Code Review / PR';
    } else if (combined.includes('interview')) {
      type = 'Interview';
    } else if (combined.includes('shortlisted')) {
      type = 'Shortlisted';
    } else if (combined.includes('assessment') || combined.includes('coding test')) {
      type = 'Assessment';
    } else if (combined.includes('offer letter')) {
      type = 'Job Offer';
    }

    return {
      ...email,
      category: 'Work',
      type,
      priority: 'High',
      summary: buildSummary(email, type),
      reasons: urgentWorkHits.length > 0 ? urgentWorkHits : [`Developer sender: ${senderEmail}`],
    };
  }

  // 3. Promotions & Paid Training Ads (checked before generic job/internship keywords so paid fee/discount offers don't look like jobs)
  const promoHits = containsAny(combined, [
    '% off',
    'off on',
    '₹3,000 off',
    'golden ticket',
    'free month',
    'offer is ending',
    'festive savings',
    'claim my new year offer',
    'your fee',
    '₹490',
    '₹99/mo',
    '₹99/month',
    'aptitude test',
    'top companies are hiring',
    'new year greeting',
  ]);
  if (
    promoHits.length > 0 ||
    PROMO_SENDERS.some((s) => senderEmail.includes(s))
  ) {
    const type = senderEmail.includes('aws-marketing') ? 'Newsletter / Marketing' : 'Promotion';
    return {
      ...email,
      category: 'Other',
      type,
      priority: 'Low',
      summary: buildSummary(email, type),
      reasons: promoHits.length > 0 ? promoHits : [`Marketing sender: ${senderEmail}`],
    };
  }

  // 4. Work: Job Alerts, Hackathons, Quizzes, Internships
  const jobHits = containsAny(combined, [
    'is hiring for',
    'jobs matching',
    'tech jobs',
    'job shortlists',
    'resume is 50+ days old',
    'hackathon',
    'zeckathon',
    'internship drive',
    'stipend-based internship',
    'enroll for quiz',
    'dataquezt',
  ]);
  if (
    jobHits.length > 0 ||
    JOB_ALERT_SENDERS.some((s) => senderEmail.includes(s))
  ) {
    let type = 'Job Alert';
    if (combined.includes('hackathon') || combined.includes('zeckathon')) {
      type = 'Hackathon / Internship';
    } else if (combined.includes('internship')) {
      type = 'Campus / Internship';
    } else if (combined.includes('quiz') || combined.includes('dataquezt')) {
      type = 'Skill Quiz / Contest';
    } else if (
      combined.includes('resume is') ||
      senderEmail.includes('resumenc@')
    ) {
      type = 'Profile Reminder';
    }
    return {
      ...email,
      category: 'Work',
      type,
      priority: 'Normal',
      summary: buildSummary(email, type),
      reasons: jobHits.length > 0 ? jobHits : [`Career alert sender: ${senderEmail}`],
    };
  }

  // 5. Newsletters & Market Digests
  const newsletterHits = containsAny(combined, [
    'newsletter',
    'digest',
    'year in review',
    'monthly ai recap',
    'nifty 50',
    'sensex',
    'soc 2',
    'zapier',
  ]);
  if (
    newsletterHits.length > 0 ||
    NEWSLETTER_SENDERS.some((s) => senderEmail.includes(s))
  ) {
    let type = 'Newsletter';
    if (senderEmail.includes('updates.share.market') || combined.includes('nifty 50')) {
      type = 'Market Digest';
    } else if (senderEmail.includes('quora.com')) {
      type = 'Digest';
    }
    return {
      ...email,
      category: 'Other',
      type,
      priority: 'Low',
      summary: buildSummary(email, type),
      reasons: newsletterHits.length > 0 ? newsletterHits : [`Digest sender: ${senderEmail}`],
    };
  }

  // 6. Personal & Community / Hobby
  const personalCommunityHits = containsAny(combined, [
    'streak',
    'puzzle',
    'r/',
    'how are you',
    'catch up',
    'dinner',
    'weekend',
    'family',
  ]);
  if (
    personalCommunityHits.length > 0 ||
    PERSONAL_COMMUNITY_SENDERS.some((s) => senderEmail.includes(s))
  ) {
    let type = 'Personal';
    if (senderEmail.includes('chess.com')) type = 'Gaming / Hobby';
    else if (senderEmail.includes('redditmail.com')) type = 'Social / Community';

    return {
      ...email,
      category: 'Personal',
      type,
      priority: type === 'Personal' ? 'Normal' : 'Low',
      summary: buildSummary(email, type),
      reasons:
        personalCommunityHits.length > 0
          ? personalCommunityHits
          : [`Personal/hobby sender: ${senderEmail}`],
    };
  }

  // 7. Direct personal fallback if sender uses a personal mailbox domain and isn't noreply
  const isAutomated = /noreply|no-reply|digest|newsletter|marketing|updates|hello@|info@|support@/i.test(
    senderEmail
  );
  if (
    !isAutomated &&
    /@(gmail\.com|outlook\.com|yahoo\.com|hotmail\.com|icloud\.com)$/i.test(senderEmail)
  ) {
    return {
      ...email,
      category: 'Personal',
      type: 'Direct Message',
      priority: 'Normal',
      summary: buildSummary(email, 'Direct Message'),
      reasons: [`Direct personal sender: ${senderEmail}`],
    };
  }

  return {
    ...email,
    category: 'Other',
    type: 'General',
    priority: 'Low',
    summary: buildSummary(email, 'General email'),
    reasons: ['No priority or work rules matched'],
  };
}

export function formatEmailDate(dateStr) {
  if (!dateStr) return 'Unknown date';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
