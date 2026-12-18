// 100% Fictional Sample Profile ("Maya Lin") + Sample Jobs so anyone opening StrateGia
// can immediately see how every step works before uploading their own resume.

export const SAMPLE_RESUME = {
  isSample: true,
  contact: {
    fullName: 'Maya Lin',
    firstName: 'Maya',
    lastName: 'Lin',
    phone: '206-555-0148',
    email: 'maya.lin.sample@example.com',
    location: 'Seattle, WA',
    linkedin: 'www.linkedin.com/in/maya-lin-sample/',
    linkedinUrl: 'https://www.linkedin.com/in/maya-lin-sample/',
    headline: 'Senior Product Operations & Program Manager | Cross-Functional Delivery & Analytics',
  },
  summary:
    'Product Operations and Program Management leader with 9+ years of experience scaling SaaS launch readiness, operational analytics, and cross-functional planning across Product, Engineering, and Go-To-Market teams. Experienced in building repeatable release workflows, executive KPI dashboards, and customer feedback loops that shorten delivery cycles and strengthen product adoption.',
  certifications: [
    'Project Management Professional (PMP)',
    'Certified Scrum Product Owner (CSPO)',
  ],
  coreCompetencies: [
    'Product Operations & Launch Readiness',
    'Cross-Functional Program Management',
    'Executive KPI Dashboards & Analytics',
    'Process Design & Workflow Automation',
    'Stakeholder Alignment & Change Management',
    'Customer Feedback & Voice of Customer',
  ],
  technicalProficiencies: [
    'Jira', 'Confluence', 'SQL', 'Tableau', 'Looker', 'Salesforce',
    'Notion', 'Asana', 'Figma', 'Productboard', 'Excel', 'Agile', 'Scrum',
  ],
  education: 'B.A. in Economics, University of Washington',
  unlistedNotes: '',
  experience: [
    {
      id: 'role-1',
      company: 'Northstar Cloud Systems',
      location: 'Seattle, WA',
      role: 'Senior Product Operations Manager',
      dates: '2022 - 2026',
      isCurrent: false,
      facts: [
        { id: 'FACT-01', text: 'Led quarterly product planning and launch readiness across 6 engineering squads and 45 go-to-market teammates, cutting release delays by 32%.' },
        { id: 'FACT-02', text: 'Built executive adoption and funnel health dashboards in SQL and Tableau, giving leadership weekly visibility into activation and retention trends.' },
        { id: 'FACT-03', text: 'Designed a unified customer feedback intake workflow connecting Salesforce support tags to Productboard, surfacing top enterprise feature gaps faster.' },
        { id: 'FACT-04', text: 'Standardized Jira sprint hygiene, release checklists, and Confluence playbooks across Product, QA, and Customer Success teams.' },
        { id: 'FACT-05', text: 'Hosted monthly cross-functional enablement workshops and office hours to drive smooth adoption of new billing and analytics features.' },
      ],
    },
    {
      id: 'role-2',
      company: 'Cascade FinTech Group',
      location: 'Bellevue, WA',
      role: 'Technical Program Manager',
      dates: '2019 - 2022',
      isCurrent: false,
      facts: [
        { id: 'FACT-06', text: 'Managed end-to-end delivery for 14 client onboarding and reporting releases across a 10-person cross-functional Agile team.' },
        { id: 'FACT-07', text: 'Automated weekly executive status and risk reporting using Jira filters and Looker, saving program leads 6 hours per week.' },
        { id: 'FACT-08', text: 'Partnered with Solution Architects and QA leads to run user acceptance testing (UAT), reducing post-launch defect escalations by 28%.' },
        { id: 'FACT-09', text: 'Documented end-to-end process maps and RACI ownership matrices to clarify handoffs between Operations and Engineering.' },
      ],
    },
    {
      id: 'role-3',
      company: 'Evergreen Analytics Co.',
      location: 'Seattle, WA',
      role: 'Business Operations Analyst',
      dates: '2017 - 2019',
      isCurrent: false,
      facts: [
        { id: 'FACT-10', text: 'Analyzed customer retention cohorts and renewal drivers in SQL and Excel to guide Customer Success outreach priorities.' },
        { id: 'FACT-11', text: 'Maintained CRM data hygiene in Salesforce and created self-serve onboarding guides for newly hired account managers.' },
      ],
    },
  ],
};

export const SAMPLE_JOBS = [
  {
    id: 'sample-job-1',
    source: 'Sample High-Match Role',
    company: 'Veridian Software',
    title: 'Lead Product Operations Manager, Platform & Launch Readiness',
    location: 'Seattle, WA (Hybrid / Remote)',
    salary: '$142,000 - $168,000',
    applyUrl: 'https://www.linkedin.com/jobs/search/?f_TPR=r604800&sortBy=DD',
    description:
      'Veridian Software is seeking a Lead Product Operations Manager to scale quarterly planning, launch readiness, and executive analytics across our Product, Engineering, and Go-To-Market teams.\n\nResponsibilities:\n- Own release readiness checklists, cross-functional launch playbooks, and enablement workshops.\n- Build SQL and Tableau or Looker KPI dashboards tracking feature adoption and customer retention.\n- Connect customer feedback from Salesforce and Customer Success into Productboard roadmaps.\n- Standardize Agile rituals and Jira workflows across 5-8 product squads.\n\nQualifications:\n- 6+ years in Product Operations, Technical Program Management, or Business Operations.\n- Hands-on experience with Jira, Confluence, SQL, Tableau, Salesforce, and Agile/Scrum (CSPO or PMP a plus).',
  },
  {
    id: 'sample-job-2',
    source: 'Sample High-Match Role',
    company: 'HarborPay Technologies',
    title: 'Senior Technical Program Manager, Enterprise Product Delivery',
    location: 'Remote (US)',
    salary: '$145,000 - $172,000',
    applyUrl: 'https://www.linkedin.com/jobs/search/?f_TPR=r604800&sortBy=DD',
    description:
      'HarborPay is hiring a Senior Technical Program Manager to coordinate multi-squad product launches, UAT sign-off, and executive status reporting.\n\nWhat You Will Do:\n- Lead Agile delivery schedules, risk logs, and RACI accountability across Product, Engineering, QA, and Operations.\n- Automate program status visibility using Jira, Confluence, Looker, and SQL.\n- Partner with Go-To-Market and Customer Success leaders on rollout enablement and adoption metrics.\n\nPreferred:\n- 5+ years of cross-functional program management in SaaS or FinTech.\n- PMP or CSPO certification and strong stakeholder alignment track record.',
  },
  {
    id: 'sample-job-3',
    source: 'Sample Transferable Match',
    company: 'Lumina Cloud',
    title: 'Business Operations & GTM Strategy Manager',
    location: 'Seattle, WA / Remote',
    salary: '$135,000 - $158,000',
    applyUrl: 'https://www.linkedin.com/jobs/search/?f_TPR=r604800&sortBy=DD',
    description:
      'Lumina Cloud needs a Business Operations & GTM Strategy Manager to build executive KPI dashboards, optimize Salesforce workflows, and partner with Product and Customer Success on customer retention.\n\nRequirements:\n- Strong SQL, Tableau, Excel, and Salesforce analytics skills.\n- Experience leading cross-functional planning, change management, and user enablement.\n- Nice to have: HubSpot or Snowflake exposure.',
  },
  {
    id: 'sample-job-4',
    source: 'Sample Low-Match Filter Example',
    company: 'Apex Robotics Lab',
    title: 'Staff Embedded C++ Firmware Architect',
    location: 'San Jose, CA (On-site)',
    salary: '$195,000 - $230,000',
    applyUrl: 'https://www.linkedin.com/jobs/search/?f_TPR=r604800&sortBy=DD',
    description:
      'Seeking a hands-on Staff Embedded Systems Engineer designing real-time RTOS firmware in C++, Rust, Kubernetes edge clusters, and custom PCB bring-up.',
  },
];
