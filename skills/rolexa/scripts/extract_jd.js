// Run on a logged-out job page: LinkedIn (/jobs/view/), Indeed (any country site, viewjob), Bayt, Naukri Gulf or GulfTalent.
// Returns the fields needed for a fit check.
(() => {
  window.scrollBy(0, 600);
  const g = s => document.querySelector(s)?.innerText.trim().replace(/\s+/g, ' ') || '';
  const h = location.hostname;
  let r = {};
  if (h.includes('linkedin.com')) {
    r = { title: g('.top-card-layout__title'), company: g('.topcard__org-name-link'), location: g('.topcard__flavor--bullet'),
      applicants: g('.num-applicants__caption'),
      criteria: [...document.querySelectorAll('.description__job-criteria-item')].map(e => e.innerText.replace(/\s+/g, ' ').trim()).join(' | '),
      description: g('.show-more-less-html__markup') };
  } else if (h.includes('indeed.com')) {
    r = { title: g('[data-testid="vj-job-title"]'), companyAndLocation: g('[data-testid="company-info-metadata"]'),
      applyType: document.querySelector('[data-testid="viewjob-indeed-apply"]') ? 'Indeed Apply' : g('[data-testid="primary-apply-action"]'),
      description: g('[data-testid="viewjob-job-content"]') };
  } else if (h.includes('bayt.com')) {
    const hd = [...document.querySelectorAll('h2,h3')].find(x => /job description/i.test(x.innerText));
    r = { title: g('h1'), pageTitle: document.title,
      apply: [...document.querySelectorAll('#applyLink_1, #apply_1, a[href*="register-j"]')].map(a => a.innerText.trim())[0] || '',
      description: (hd?.closest('.card-content')?.innerText || '').replace(/\s+/g, ' ').trim() };
  } else if (h.includes('naukrigulf.com')) {
    r = { title: g('.jd-header .info-position') || g('h1'), company: g('.jd-header .info-org'),
      workType: (document.title.match(/\b(On-site|Remote|Hybrid)\b/i) || [])[1] || '',
      apply: [...document.querySelectorAll('button,a')].map(b => b.innerText.trim()).find(t => /apply/i.test(t)) || '',
      candidateProfile: g('.candidate-profile'), description: g('.job-description') };
  } else if (h.includes('gulftalent.com')) {
    // The .job-description panel opens with a grid of facts (Job Type, Nationality, Salary, Gender, Arabic Fluency, ...).
    const jd = document.querySelector('.job-description');
    const facts = {};
    jd?.querySelectorAll('.space-bottom-xs').forEach(b => {
      const s = b.querySelectorAll('span');
      if (s.length >= 2) facts[s[0].innerText.trim()] = s[1].innerText.replace(/\s+/g, ' ').trim();
    });
    const body = jd ? [...jd.children].filter(c => !c.matches('h3, .space-bottom-sm')).map(c => c.innerText).join(' ') : '';
    const hs = [...document.querySelectorAll('h2.panel-title')].map(e => e.innerText.trim());
    r = { title: g('h1[data-cy="job-title"]') || g('h1'), company: hs[0] || '', location: hs[1] || '',
      posted: ((document.querySelector('main')?.innerText || '').match(/Posted\s+[^\n]*?ago/i) || [''])[0],
      // SITES.md Fit: a nationality list that leaves out the user's nationality is Weak.
      nationality: facts['Nationality'] || '', salary: facts['Salary'] || '', jobType: facts['Job Type'] || '',
      arabic: facts['Arabic Fluency'] || '', gender: facts['Gender'] || '',
      apply: g('[data-cy="top-apply-btn"]'),
      description: (body.trim() ? body : jd?.innerText || '').replace(/\s+/g, ' ').trim() };
  }
  const d = r.description || '';
  r.workTypeMentions = [...new Set((d.match(/\b(fully remote|remote|hybrid|on-?site|in-office|in person)\b/gi) || []).map(x => x.toLowerCase()))];
  r.description = d.slice(0, 6000);
  r.blocked = !!document.querySelector('#challenge-form, .cf-browser-verification, iframe[src*="challenges"], #cf-challenge-running');
  return r;
})()
