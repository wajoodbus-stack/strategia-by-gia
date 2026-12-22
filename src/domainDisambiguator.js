// Universal Umbrella-Role & Sub-Domain Disambiguator
// Prevents false 60%+ matches caused by overloaded career titles & skills that mean completely
// different specialties across industries (Compliance, QA, Contracts, Risk & Audit, Research,
// Writing/Editorial, Production, Operations, and Security).

export const UMBRELLA_FAMILIES = [
  {
    id: 'compliance',
    label: 'Compliance',
    titleTriggerRx: /\b(compliance|regulatory|aml\b|bsa\b|kyc\b|sanctions|ehs\b|osha\b|sox\b|trade\s+compliance|export\s+control)\b/i,
    genericSkills: ['compliance', 'regulatory compliance', 'risk management', 'audit'],
    subdomains: [
      {
        id: 'financial_aml',
        label: 'Financial / AML / KYC / Banking Compliance',
        domains: ['finance'],
        rx: /\b(aml\b|bsa\b|kyc\b|kyb\b|fincen|ofac|sanctions|anti[- ]money\s+laundering|financial\s+crimes?|broker[- ]dealer|finra|sec\s+compliance|money\s+transmitter|bank\s+secrecy|cfpb|consumer\s+lending|payments?\s+compliance|crypto\s+compliance|digital\s+assets?\s+compliance|sox\s+compliance|sarbanes[- ]oxley|tax\s+compliance|transaction\s+monitoring|suspicious\s+activity|sar\s+filing|mortgage\s+compliance|lending\s+compliance|banking\s+regulations?|fintech\s+compliance)\b/i,
      },
      {
        id: 'clinical_healthcare',
        label: 'Healthcare / Clinical / HIPAA / FDA Compliance',
        domains: ['healthcare'],
        rx: /\b(hipaa|hitech|fda\s+21\s+cfr|21\s+cfr|ich[- ]?gcp|\bgcp\b|\bgmp\b|\bglp\b|clinical\s+compliance|clinical\s+trials?|irb\b|medicare|medicaid|cms\s+compliance|healthcare\s+compliance|health\s+plan\s+compliance|medical\s+device|pharmacovigilance|patient\s+privacy|stark\s+law|anti[- ]kickback|coding\s+compliance|hospital\s+compliance|pharma\s+compliance)\b/i,
      },
      {
        id: 'cyber_privacy',
        label: 'Cybersecurity / InfoSec / SOC 2 / Privacy Compliance',
        domains: ['cybersecurity'],
        rx: /\b(soc\s*2|soc2|iso\s*27001|nist\s*800|fedramp|pci[- ]?dss|\bgrc\b|infosec|information\s+security|cybersecurity|cloud\s+security|security\s+compliance|data\s+privacy|privacy\s+compliance|gdpr|ccpa|cpra|ai\s+governance|trust\s+&\s+assurance|cissp|cism|cisa|vulnerability|zero\s+trust)\b/i,
      },
      {
        id: 'govcon_proposal',
        label: 'Proposal / RFP / Procurement / GovCon Compliance',
        domains: ['proposal'],
        rx: /\b(rfp\b|rfi\b|rfq\b|proposal|compliance\s+matri(?:x|ces)|far\/dfars|\bfar\b|\bdfars\b|govcon|government\s+contracting|federal\s+procurement|state\s+procurement|solicitation|shipley|apmp|grant\s+compliance|bid\s+compliance|subcontract\s+compliance|dcaa|procurement\s+compliance)\b/i,
      },
      {
        id: 'ehs_trade',
        label: 'EHS / Safety / Environmental / Trade & Export Compliance',
        domains: ['supplyChain'],
        rx: /\b(ehs\b|osha\b|epa\b|environmental\s+compliance|health\s+and\s+safety|occupational\s+safety|hazardous\s+materials|trade\s+compliance|export\s+control|export\s+compliance|import\/export|customs\s+compliance|\bitar\b|\bear\b|harmonized\s+tariff|product\s+safety|rohs|reach\s+compliance|dot\s+compliance|fleet\s+compliance|food\s+safety)\b/i,
      },
      {
        id: 'hr_labor',
        label: 'HR / Employment / Payroll & Labor Compliance',
        domains: ['hr'],
        rx: /\b(hr\s+compliance|employment\s+compliance|labor\s+compliance|wage\s+and\s+hour|flsa\b|fmla\b|eeoc\b|ofccp\b|i-9\s+compliance|payroll\s+compliance|benefits\s+compliance|erisa\b|aca\s+compliance|immigration\s+compliance|workforce\s+compliance)\b/i,
      },
    ],
    // If a proposal candidate sees a bare "Compliance Specialist" with zero proposal/procurement terms
    fallbackGuard: ({ titleLower, jdLower, domainPrimary }) => {
      if (
        /\bcompliance\b/i.test(titleLower) &&
        domainPrimary === 'proposal' &&
        !/\b(proposal|rfp|rfi|rfq|bid|procurement|govcon|far|dfars|grant|solicitation|contract)\b/i.test(jdLower)
      ) {
        return {
          jobSub: { id: 'non_proposal_compliance', label: 'Corporate / Regulatory Compliance (Non-Proposal)' },
          candLabel: 'Proposal, RFP & Procurement Compliance',
          reason: 'Different compliance specialization: this posting is a general corporate/regulatory compliance role rather than RFP, bid, or procurement compliance.',
        };
      }
      return null;
    },
  },
  {
    id: 'qa',
    label: 'Quality Assurance',
    titleTriggerRx: /\b(quality\s+assurance|quality\s+control|quality\s+(?:engineer|analyst|specialist|manager|inspector|lead|coordinator)|sdet\b|\bqa\b|\bqc\b)\b/i,
    genericSkills: ['quality assurance', 'quality control', 'qa', 'uat'],
    subdomains: [
      {
        id: 'software_qa',
        label: 'Software QA & Test Automation (SDET)',
        domains: ['engineering'],
        rx: /\b(sdet|selenium|cypress|playwright|appium|junit|pytest|testng|automated\s+testing|test\s+automation|regression\s+testing|ci\/cd|api\s+testing|postman|load\s+testing|jmeter|bug\s+tracking|software\s+qa|qa\s+engineer|mobile\s+qa|qa\s+automation)\b/i,
      },
      {
        id: 'clinical_pharma_qa',
        label: 'Clinical / Pharma / Biotech Quality Assurance (GCP/GMP)',
        domains: ['healthcare'],
        rx: /\b(\bgcp\b|\bgmp\b|\bglp\b|cgmp|fda\s+21\s+cfr|21\s+cfr|capa\b|clinical\s+qa|clinical\s+quality|pharmacovigilance|etmf|batch\s+record|validation\s+protocol|biotech\s+quality|pharma\s+quality|medical\s+device\s+qa|iso\s*13485|laboratory\s+qc|assay\s+qc)\b/i,
      },
      {
        id: 'manufacturing_qc',
        label: 'Manufacturing / Hardware / Plant Quality Control',
        domains: ['supplyChain'],
        rx: /\b(iso\s*9001|six\s+sigma|lean\s+manufacturing|spc\b|statistical\s+process\s+control|cmm\b|caliper|micrometer|assembly\s+line|plant\s+quality|factory\s+qc|incoming\s+inspection|supplier\s+quality\s+engineer|hardware\s+quality|pcb\s+inspection|food\s+quality|haccp|sqf)\b/i,
      },
      {
        id: 'proposal_editorial_qa',
        label: 'Proposal / Editorial / Document Quality Assurance',
        domains: ['proposal', 'comms'],
        rx: /\b(proposal\s+qa|red\s+team|pink\s+team|gold\s+team|color\s+review|compliance\s+matrix|rfp\b|proofreading|copyediting|desktop\s+publishing|editorial\s+qa|document\s+control|apmp|shipley)\b/i,
      },
    ],
  },
  {
    id: 'contracts',
    label: 'Contracts',
    titleTriggerRx: /\b(contracts?\s+(?:manager|specialist|administrator|coordinator|analyst|negotiator|lead|director|counsel)|subcontracts?\s+(?:manager|administrator|specialist)|contracting\s+(?:officer|specialist|manager))\b/i,
    genericSkills: ['contracts management', 'contract negotiation', 'subcontract management', 'compliance'],
    subdomains: [
      {
        id: 'govcon_contracts',
        label: 'Federal / GovCon Contracts & Subcontracts (FAR/DFARS)',
        domains: ['proposal'],
        rx: /\b(far\/dfars|\bfar\b|\bdfars\b|govcon|federal\s+contracts?|government\s+contracting|cpars|dcaa|idiq|gwac|gsa\s+schedule|teaming\s+agreement|subcontract\s+administration|cost[- ]plus|firm[- ]fixed[- ]price|rfp\b|solicitation)\b/i,
      },
      {
        id: 'healthcare_payer_contracts',
        label: 'Healthcare Payer & Managed Care Contracting',
        domains: ['healthcare'],
        rx: /\b(payer\s+contracting|managed\s+care|provider\s+contracting|reimbursement\s+rates?|medicare\s+advantage|medicaid\s+contracting|health\s+plan\s+contracting|hospital\s+contracting|fee\s+schedule|cpt\s+codes?|value[- ]based\s+care)\b/i,
      },
      {
        id: 'construction_realestate_contracts',
        label: 'Construction / Real Estate / Leasing Contracts',
        domains: ['supplyChain'],
        rx: /\b(construction\s+contracts?|aia\s+contracts?|general\s+contractor|change\s+orders?|lien\s+waivers?|commercial\s+leasing|real\s+estate\s+contracts?|property\s+lease|epc\s+contracts?|surety\s+bonds?)\b/i,
      },
      {
        id: 'saas_commercial_contracts',
        label: 'Commercial SaaS Deal Desk & Sales Contracting',
        domains: ['sales', 'legal'],
        rx: /\b(deal\s+desk|saas\s+contracts?|msa\b|order\s+forms?|cpq\b|salesforce\s+cpq|commercial\s+redlining|enterprise\s+sales\s+contracts?|dpa\b|sla\s+negotiation|arr\b|subscription\s+agreements?)\b/i,
      },
      {
        id: 'legal_counsel_contracts',
        label: 'Licensed Legal / Attorney Contracts Counsel',
        domains: ['legal'],
        rx: /\b(juris\s+doctor|\bj\.?d\.?\b|active\s+bar|bar\s+admission|attorney|associate\s+general\s+counsel|commercial\s+counsel|contracts?\s+counsel|licensed\s+to\s+practice\s+law)\b/i,
      },
    ],
  },
  {
    id: 'risk_audit',
    label: 'Risk & Audit',
    titleTriggerRx: /\b(risk\s+(?:manager|analyst|specialist|officer|lead|director|associate|engineer)|auditor|internal\s+audit|audit\s+(?:manager|analyst|specialist|lead|senior|director))\b/i,
    genericSkills: ['risk management', 'audit', 'compliance', 'governance'],
    subdomains: [
      {
        id: 'financial_credit_sox_audit',
        label: 'Financial / Credit / Fraud / SOX & CPA Audit',
        domains: ['finance'],
        rx: /\b(\bcpa\b|big\s*4|sox\s*404|sarbanes[- ]oxley|gaap|general\s+ledger|financial\s+audit|credit\s+risk|market\s+risk|fraud\s+risk|chargeback|underwriting|actuarial|basel|stress\s+testing|treasury\s+risk|tax\s+audit|financial\s+statements?)\b/i,
      },
      {
        id: 'cyber_it_risk_audit',
        label: 'Cybersecurity / IT / SOC 2 / Third-Party Vendor Risk',
        domains: ['cybersecurity'],
        rx: /\b(soc\s*2|iso\s*27001|nist|fedramp|\bcisa\b|\bcissp\b|\bcism\b|it\s+audit|security\s+audit|cyber\s+risk|third[- ]party\s+risk|tprm\b|vendor\s+security|cloud\s+risk|infosec\s+risk|grc\b|penetration\s+test|access\s+controls?)\b/i,
      },
      {
        id: 'clinical_safety_risk',
        label: 'Clinical / Patient Safety / Pharmacovigilance Risk',
        domains: ['healthcare'],
        rx: /\b(pharmacovigilance|adverse\s+events?|patient\s+safety|clinical\s+risk|rems\b|clinical\s+audit|gcp\s+audit|etmf\s+audit|fda\s+inspection|hospital\s+risk|medical\s+malpractice)\b/i,
      },
      {
        id: 'physical_ehs_risk',
        label: 'Physical / EHS / Safety & Supply Chain Risk',
        domains: ['supplyChain'],
        rx: /\b(ehs\b|osha\b|workers?\s+comp|environmental\s+risk|fleet\s+safety|loss\s+prevention\s+audit|inventory\s+audit|warehouse\s+safety|workplace\s+safety|hazardous)\b/i,
      },
    ],
  },
  {
    id: 'research',
    label: 'Research',
    titleTriggerRx: /\b(researcher|research\s+(?:scientist|engineer|analyst|associate|manager|coordinator|director|lead|specialist)|ux\s+research|user\s+research|market\s+research|clinical\s+research)\b/i,
    genericSkills: ['qualitative research', 'academic research', 'market research', 'ux research'],
    subdomains: [
      {
        id: 'ux_user_research',
        label: 'UX / User & Design Research',
        domains: ['design'],
        rx: /\b(ux\s+research|user\s+research|usability\s+testing|figma|wireframe|prototype|user\s+interviews?|journey\s+map|design\s+research|usertesting|dovetail|heuristic\s+evaluation)\b/i,
      },
      {
        id: 'wetlab_clinical_research',
        label: 'Clinical / Wet-Lab / Biotech Research',
        domains: ['healthcare'],
        rx: /\b(clinical\s+research|clinical\s+trials?|wet\s+lab|pcr\b|elisa\b|cell\s+culture|assay|biochemistry|molecular\s+biology|oncology|irb\b|medidata|etmf|phase\s+i|phase\s+ii|phase\s+iii|biostatistic|laboratory|pipett)\b/i,
      },
      {
        id: 'ai_ml_research',
        label: 'AI / Machine Learning Research Scientist',
        domains: ['engineering', 'data'],
        rx: /\b(pytorch|tensorflow|deep\s+learning|neural\s+network|reinforcement\s+learning|llm\s+training|pre[- ]training|post[- ]training|cuda|transformer\s+architecture|neurips|icml|iclr|phd\s+in\s+computer\s+science|research\s+scientist.*(?:ai|ml|machine\s+learning))\b/i,
      },
      {
        id: 'equity_market_research',
        label: 'Financial / Equity / Investment Research',
        domains: ['finance'],
        rx: /\b(equity\s+research|investment\s+research|bloomberg\s+terminal|dcf\s+model|financial\s+modeling|buy[- ]side|sell[- ]side|hedge\s+fund|cfa\b|earnings\s+model|fixed\s+income|macro\s+research)\b/i,
      },
      {
        id: 'policy_academic_research',
        label: 'Policy / Nonprofit / Grant & Academic Research',
        domains: ['education', 'legal'],
        rx: /\b(public\s+policy\s+research|legislative\s+research|grant\s+research|program\s+evaluation|sociology|higher\s+education|think\s+tank|nonprofit\s+research|advocacy\s+research|curriculum\s+research)\b/i,
      },
    ],
  },
  {
    id: 'writing_editorial',
    label: 'Writing & Editorial',
    titleTriggerRx: /\b(writer|copywriter|editor|editorial|content\s+(?:designer|strategist|writer|manager|specialist)|technical\s+writer|proposal\s+writer|grant\s+writer|journalist|reporter)\b/i,
    genericSkills: ['technical writing', 'technical editing', 'editorial', 'copywriting', 'content strategy'],
    subdomains: [
      {
        id: 'proposal_grant_writing',
        label: 'Proposal / RFP & Grant Writing',
        domains: ['proposal'],
        rx: /\b(proposal\s+writ|rfp\b|rfi\b|rfq\b|grant\s+writ|shipley|apmp|color\s+review|compliance\s+matrix|govcon|federal\s+proposal|solicitation|bid\s+writ|past\s+performance)\b/i,
      },
      {
        id: 'dev_api_tech_writing',
        label: 'Developer / API / SDK Technical Writing',
        domains: ['engineering'],
        rx: /\b(api\s+doc|sdk\s+doc|docs[- ]as[- ]code|openapi|swagger|graphql|markdown|github\s+pull\s+request|developer\s+portal|code\s+samples?|python|javascript|cli\s+reference|docusaurus|readme)\b/i,
      },
      {
        id: 'marketing_seo_copy',
        label: 'Marketing / SEO / Brand & Social Copywriting',
        domains: ['marketing'],
        rx: /\b(seo\b|sem\b|ad\s+copy|paid\s+social|email\s+campaigns?|conversion\s+copy|brand\s+voice|landing\s+pages?|tiktok|instagram|hubspot|marketo|demand\s+gen|ecommerce\s+copy)\b/i,
      },
      {
        id: 'ux_content_design',
        label: 'UX Writing & Product Content Design',
        domains: ['design'],
        rx: /\b(ux\s+writ|content\s+design|microcopy|ui\s+copy|figma|design\s+system|in[- ]product\s+messaging|onboarding\s+flows?|product\s+copy)\b/i,
      },
      {
        id: 'journalism_pr_editorial',
        label: 'Journalism / Newsroom / PR & Broadcast Editorial',
        domains: ['comms'],
        rx: /\b(newsroom|journalis|breaking\s+news|press\s+release|media\s+relations|broadcast|investigative\s+report|ap\s+style|byline|podcast\s+producer|crisis\s+communications)\b/i,
      },
    ],
  },
  {
    id: 'production',
    label: 'Production',
    titleTriggerRx: /\b(production\s+(?:manager|specialist|coordinator|supervisor|planner|lead|engineer|assistant|director)|post[- ]production|video\s+producer|film\s+producer|broadcast\s+producer)\b/i,
    genericSkills: ['proposal production', 'desktop publishing', 'operations'],
    subdomains: [
      {
        id: 'proposal_doc_production',
        label: 'Proposal / Document / Desktop Publishing Production',
        domains: ['proposal', 'comms'],
        rx: /\b(proposal\s+production|desktop\s+publishing|rfp\b|document\s+production|adobe\s+indesign|microsoft\s+word|volume\s+production|bid\s+production|shipley|apmp|sharepoint|formatting|print\s+production)\b/i,
      },
      {
        id: 'manufacturing_plant_production',
        label: 'Manufacturing / Plant / Factory Production',
        domains: ['supplyChain'],
        rx: /\b(manufacturing|assembly\s+line|factory|plant\s+floor|shift\s+supervisor|cnc\b|machining|lean\s+manufacturing|six\s+sigma|oee\b|production\s+line|forklift|osha\b|warehouse|packaging\s+line|erp\b|sap\s+pp)\b/i,
      },
      {
        id: 'media_video_event_production',
        label: 'Media / Video / Film / Broadcast & Event Production',
        domains: ['marketing', 'comms'],
        rx: /\b(video\s+production|film\s+production|broadcast|premiere\s+pro|after\s+effects|davinci\s+resolve|camera\s+operator|lighting|sound\s+mixing|live\s+event\s+production|stage\s+manager|post[- ]production|shoot\s+schedule|studio\s+production)\b/i,
      },
    ],
  },
  {
    id: 'operations',
    label: 'Operations',
    titleTriggerRx: /\b(operations\s+(?:manager|coordinator|specialist|analyst|lead|director|supervisor|engineer|associate)|plant\s+operations|warehouse\s+operations|store\s+operations|clinical\s+operations|security\s+operations|it\s+operations)\b/i,
    genericSkills: ['operations', 'process improvement', 'workflow automation'],
    subdomains: [
      {
        id: 'physical_warehouse_ops',
        label: 'Warehouse / Logistics / Fleet / Manufacturing Operations',
        domains: ['supplyChain', 'retail'],
        rx: /\b(warehouse|fulfillment\s+center|forklift|dock\s+scheduling|freight|trucking|fleet\s+operations|shipping\s+and\s+receiving|wms\b|inventory\s+shrinkage|plant\s+operations|manufacturing\s+floor|distribution\s+center|store\s+operations|multi[- ]unit\s+retail)\b/i,
      },
      {
        id: 'clinical_lab_ops',
        label: 'Clinical / Hospital / Wet-Lab Operations',
        domains: ['healthcare'],
        rx: /\b(clinical\s+operations|clinical\s+trials?|patient\s+care|hospital\s+operations|clinic\s+operations|epic\s+ehr|hipaa|irb\b|etmf|cro\s+management|laboratory\s+operations|specimen|phlebotomy|pharmacy\s+operations)\b/i,
      },
      {
        id: 'it_devops_secops',
        label: 'IT Infrastructure / DevOps / Cloud & Security Operations (SecOps)',
        domains: ['engineering', 'cybersecurity'],
        rx: /\b(devops|secops|soc\s+analyst|site\s+reliability|sre\b|kubernetes|terraform|linux\s+administration|server\s+infrastructure|network\s+operations|noc\b|siem\b|incident\s+response|active\s+directory|helpdesk|it\s+support\s+operations)\b/i,
      },
      {
        id: 'biz_product_gtm_ops',
        label: 'Product / Business / Program / Revenue / Proposal Operations',
        domains: ['productOps', 'proposal', 'sales', 'client', 'marketing', 'finance', 'data'],
        rx: /\b(product\s+operations|business\s+operations|bizops|revenue\s+operations|revops|sales\s+operations|marketing\s+operations|proposal\s+operations|program\s+operations|customer\s+operations|jira|confluence|salesforce|hubspot|kpi\s+dashboard|launch\s+readiness|quarterly\s+planning|stakeholder)\b/i,
      },
    ],
  },
  {
    id: 'security',
    label: 'Security',
    titleTriggerRx: /\b(security\s+(?:engineer|analyst|manager|specialist|officer|architect|director|coordinator|lead|guard)|cybersecurity|infosec|information\s+security|physical\s+security|facility\s+security|securities\s+(?:analyst|trader|operations))\b/i,
    genericSkills: ['cybersecurity', 'security audits', 'risk management', 'compliance'],
    subdomains: [
      {
        id: 'cyber_infosec',
        label: 'Cybersecurity / InfoSec / Cloud Security',
        domains: ['cybersecurity', 'engineering'],
        rx: /\b(cybersecurity|infosec|appsec|cloud\s+security|siem\b|iam\b|zero\s+trust|soc\s*2|iso\s*27001|nist|fedramp|vulnerability|penetration\s+testing|threat\s+modeling|cissp|cism|devsecops|endpoint\s+detection|incident\s+response|firewall)\b/i,
      },
      {
        id: 'physical_site_security',
        label: 'Physical / Site / Executive Protection Security',
        domains: [],
        rx: /\b(physical\s+security|security\s+guard|patrol|cctv|badge\s+access|executive\s+protection|armed\s+security|unarmed\s+security|surveillance\s+cameras?|campus\s+safety|loss\s+prevention\s+officer|emergency\s+response\s+team|guard\s+card)\b/i,
      },
      {
        id: 'industrial_fso_security',
        label: 'Industrial / Facility Security Officer (FSO / DCSA)',
        domains: ['proposal'],
        rx: /\b(facility\s+security\s+officer|\bfso\b|nispom|dcsa\b|diss\b|jpas|scif\b|personnel\s+security|cleared\s+facility|industrial\s+security|visit\s+authorization|dd254)\b/i,
      },
      {
        id: 'financial_securities',
        label: 'Financial Securities / Capital Markets / FINRA',
        domains: ['finance'],
        rx: /\b(securities\s+trading|series\s*7|series\s*63|finra|broker[- ]dealer|equity\s+securities|fixed\s+income\s+securities|sec\s+filings?|trade\s+settlement|clearinghouse|custody\s+operations)\b/i,
      },
    ],
  },
];

function detectMatchingSubdomains(subdomains, text) {
  const hay = String(text || '');
  const hits = [];
  for (const sub of subdomains) {
    if (sub.rx.test(hay)) hits.push(sub);
  }
  return hits;
}

/**
 * Evaluates whether a job posting sits in a DIFFERENT sub-specialty of an overloaded umbrella
 * role (Compliance, QA, Contracts, Risk/Audit, Research, Writing/Editorial, Production,
 * Operations, Security) than the candidate's verified Master Profile.
 *
 * Returns null if the role is compatible, or a structured mismatch descriptor if incompatible.
 */
export function evaluateUmbrellaRoleMismatch({ job, candidateFullBag, domain }) {
  const titleLower = String(job?.title || '').toLowerCase();
  const jdText = `${job?.title || ''} ${job?.description || ''}`;
  const jdLower = jdText.toLowerCase();
  const domainPrimary = domain?.primary || 'general';

  for (const family of UMBRELLA_FAMILIES) {
    if (!family.titleTriggerRx.test(titleLower)) continue;

    // Detect sub-domain(s) in job title first (strongest signal), then full posting
    const titleSubs = detectMatchingSubdomains(family.subdomains, job?.title || '');
    const bodySubs = detectMatchingSubdomains(family.subdomains, jdText);
    const jobSubs = titleSubs.length ? titleSubs : bodySubs;

    if (jobSubs.length > 0) {
      const candSubs = detectMatchingSubdomains(family.subdomains, candidateFullBag);
      const candSubIds = new Set(candSubs.map((s) => s.id));

      // Overlap in explicit resume evidence -> compatible!
      if (jobSubs.some((sub) => candSubIds.has(sub.id))) continue;

      // Primary domain natively belongs to this sub-domain -> compatible!
      if (jobSubs.some((sub) => (sub.domains || []).includes(domainPrimary))) continue;

      const primaryJobSub = jobSubs[0];
      const candLabel = candSubs.length
        ? candSubs.map((s) => s.label).slice(0, 2).join(' / ')
        : domain?.label || 'your verified career track';

      return {
        familyId: family.id,
        familyLabel: family.label,
        jobSub: primaryJobSub,
        candLabel,
        genericSkills: family.genericSkills || [],
        reason: `Different ${family.label.toLowerCase()} specialization: this posting focuses on ${primaryJobSub.label}, whereas your resume reflects ${candLabel}.`,
      };
    }

    if (typeof family.fallbackGuard === 'function') {
      const fb = family.fallbackGuard({ titleLower, jdLower, domainPrimary, candidateFullBag });
      if (fb) {
        return {
          familyId: family.id,
          familyLabel: family.label,
          genericSkills: family.genericSkills || [],
          ...fb,
        };
      }
    }
  }

  return null;
}
