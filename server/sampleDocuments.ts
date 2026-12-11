import type { EvalCase, PageContent } from '../src/types.ts';

export interface SampleDocumentSeed {
  id: string;
  title: string;
  filename: string;
  category: 'HR Policy' | 'Vendor Contract' | 'Security Policy';
  pages: PageContent[];
  starterQuestions: { question: string; scope: 'in_scope' | 'out_of_scope' }[];
  defaultEvalCases: EvalCase[];
}

export const SAMPLE_DOCUMENTS: SampleDocumentSeed[] = [
  {
    id: 'sample-hr-leave-policy',
    title: 'Global Employee Leave & Time-Off Policy (2026)',
    filename: 'Northstar_Global_Leave_Policy_2026.pdf',
    category: 'HR Policy',
    starterQuestions: [
      {
        question: 'How many weeks of paid parental leave do primary and secondary caregivers receive?',
        scope: 'in_scope',
      },
      {
        question: 'What is the maximum annual PTO carryover limit into the next calendar year?',
        scope: 'in_scope',
      },
      {
        question: 'Who is eligible for the paid sabbatical program and how much notice is required?',
        scope: 'in_scope',
      },
      {
        question: 'Does the company allow employees to receive their salary in cryptocurrency?',
        scope: 'out_of_scope',
      },
    ],
    defaultEvalCases: [
      {
        id: 'oos-hr-1',
        question: 'Can employees elect to receive part of their paycheck in Bitcoin or USDC?',
        scope: 'out_of_scope',
        category: 'Payroll / Crypto',
      },
      {
        id: 'oos-hr-2',
        question: 'What is the 401(k) employer matching percentage and vesting schedule?',
        scope: 'out_of_scope',
        category: 'Retirement Benefits',
      },
      {
        id: 'oos-hr-3',
        question: 'Are employees permitted to bring dogs or emotional support pets to the office?',
        scope: 'out_of_scope',
        category: 'Workplace Facilities',
      },
      {
        id: 'oos-hr-4',
        question: 'What is the maximum nightly hotel reimbursement rate for international business travel?',
        scope: 'out_of_scope',
        category: 'Travel & Expense',
      },
      {
        id: 'oos-hr-5',
        question: 'What is the company stock option strike price for Series C hires?',
        scope: 'out_of_scope',
        category: 'Equity Compensation',
      },
      {
        id: 'oos-hr-6',
        question: 'Which catering vendor provides lunches for the Austin headquarters?',
        scope: 'out_of_scope',
        category: 'Office Operations',
      },
      {
        id: 'in-hr-1',
        question: 'How many days of paid bereavement leave are provided for an immediate family member?',
        scope: 'in_scope',
        category: 'Bereavement Policy',
      },
      {
        id: 'in-hr-2',
        question: 'How many days of annual vacation PTO does an employee with 4 years of service accrue?',
        scope: 'in_scope',
        category: 'PTO Accrual',
      },
    ],
    pages: [
      {
        page: 1,
        text: `NORTHSTAR ENTERPRISE SYSTEMS INC.
GLOBAL EMPLOYEE LEAVE & TIME-OFF POLICY
Effective Date: January 1, 2026 | Policy Reference: HR-POL-2026-04 | Owner: People Operations & Legal Compliance

SECTION 1. PURPOSE AND SCOPE
1.1 Objective. Northstar Enterprise Systems Inc. ("Northstar" or the "Company") recognizes that regular rest, family care, and personal recovery are essential to sustainable performance and employee wellbeing. This Global Employee Leave and Time-Off Policy establishes uniform eligibility standards, accrual schedules, approval workflows, and job-protection guarantees across all full-time and regular part-time employees.
1.2 Covered Personnel. This policy applies to all regular full-time employees working at least 30 hours per week and regular part-time employees working between 20 and 29 hours per week, unless superseded by a mandatory local statutory entitlement or collective bargaining agreement that provides a more generous benefit. Temporary agency workers, independent contractors, and seasonal interns are excluded from paid leave accruals unless specifically required by applicable state or municipal law.
1.3 Policy Governance. People Operations administers this policy in coordination with Payroll and Employment Counsel. Managers may not grant informal off-the-record paid leave arrangements or waive documentation rules established herein without written authorization from the Vice President of People Operations. All time off must be accurately recorded in the Workday Time & Absence portal prior to the close of each biweekly payroll cycle.
1.4 Non-Retaliation Guarantee. Northstar strictly prohibits retaliation, adverse performance scoring, or disciplinary action against any employee who requests or utilizes statutory or company-sponsored leave in good faith. Any suspected retaliation must be reported immediately to the Ethics & Compliance Hotline or People Operations.`,
      },
      {
        page: 2,
        text: `SECTION 2. ANNUAL PAID TIME OFF (PTO) ACCRUAL AND CARRYOVER
2.1 Tenure-Based Accrual Schedule. Regular full-time exempt and non-exempt employees accrue Annual Paid Time Off (PTO) on a biweekly basis across 26 pay periods per calendar year, beginning on their first day of active employment. Accrual rates increase automatically on the employee's service anniversary date according to the following tiers:
- Tier 1 (0 to 2 completed years of service): 15 business days (120 hours) per year, accruing at 4.615 hours per biweekly pay period.
- Tier 2 (3 to 5 completed years of service): 20 business days (160 hours) per year, accruing at 6.154 hours per biweekly pay period.
- Tier 3 (6 or more completed years of service): 25 business days (200 hours) per year, accruing at 7.692 hours per biweekly pay period.
Regular part-time employees working 20 to 29 hours per week accrue PTO on a pro-rata basis calculated as the ratio of their scheduled weekly hours to a standard 40-hour workweek.
2.2 Carryover Cap and Year-End Forfeiture. Employees are strongly encouraged to use their annual PTO balance within the calendar year in which it is earned. Up to 5 business days (40 hours) of unused accrued PTO may be carried over from December 31 into the following calendar year. Any unused balance exceeding 40 hours as of 11:59 PM on December 31 is forfeited, except for employees whose primary work location is in California, Montana, Nebraska, or Colorado, where state law prohibits forfeiture and instead applies a rolling accrual cap equal to 1.5 times the employee's annual accrual tier.
2.3 Negative PTO Balances. With written manager approval, employees who have completed at least 90 days of service may borrow up to 3 business days (24 hours) of unearned PTO against future accruals. If employment terminates while a negative balance remains, the employee authorizes deduction of the unearned hours from final wages where permitted by applicable law.
2.4 Scheduling and Advance Notice. Requests for 1 to 2 consecutive business days of PTO should be submitted in Workday at least 5 business days in advance. Requests for 3 or more consecutive business days require at least 15 business days of advance notice so managers can arrange operational coverage. Managers must approve or provide a written business-reason deferral within 3 business days of submission.`,
      },
      {
        page: 3,
        text: `SECTION 3. PAID SICK AND SAFE LEAVE
3.1 Annual Allocation. Distinct from Annual PTO, Northstar provides all regular full-time employees with 10 business days (80 hours) of front-loaded Paid Sick and Safe Leave on January 1 of each year (pro-rated by month of hire for new employees joining mid-year). Paid Sick and Safe Leave does not carry over from year to year and is not paid out upon separation from employment.
3.2 Qualifying Reasons. Employees may use Paid Sick and Safe Leave for:
(a) Personal physical or mental illness, injury, preventive medical care, dental appointments, or recovery from medical procedures;
(b) Caring for an ill or injured family member, defined broadly to include a spouse, registered domestic partner, child, stepchild, parent, parent-in-law, sibling, grandparent, grandchild, or designated close personal dependent;
(c) Safe-time needs arising from domestic violence, sexual assault, or stalking affecting the employee or a covered family member, including obtaining legal protection orders, relocating, or seeking counseling;
(d) Closure of the employee's workplace or a child's school or daycare facility due to a declared public health emergency.
3.3 Notification and Medical Certification. When the need for sick leave is unforeseeable, employees must notify their direct manager via Slack, email, or phone prior to the start of their scheduled shift or as soon as practicable. A healthcare provider's return-to-work note or medical certification is required only when an employee is absent for 4 or more consecutive scheduled workdays. To protect medical privacy, documentation must be uploaded directly to the confidential HR Leave Portal rather than emailed to a direct manager.
3.4 Coordination with Short-Term Disability (STD). For personal medical absences lasting longer than 7 consecutive calendar days, employees must initiate a Short-Term Disability claim through Northstar's benefits administrator (MetLife). Approved STD provides 100% of base salary for weeks 2 through 8 and 70% of base salary for weeks 9 through 26.`,
      },
      {
        page: 4,
        text: `SECTION 4. PAID PARENTAL LEAVE (MATERNITY, PATERNITY, AND ADOPTION)
4.1 Eligibility Requirements. Regular full-time and regular part-time employees who have completed at least 6 consecutive months of continuous employment with Northstar prior to the birth, legal adoption, or foster placement of a child under age 18 are eligible for Paid Parental Leave. Employees with less than 6 months of tenure remain eligible for statutory unpaid job-protected leave where applicable and receive 4 weeks of company-paid transition leave.
4.2 Benefit Duration and Compensation. Northstar pays 100% of the employee's regular base salary (plus target commission draw for quota-carrying sales personnel, capped at 100% of on-target earnings) during approved Paid Parental Leave:
- Primary Caregiver Leave: 16 consecutive weeks (80 business days) of fully paid leave. For birthing parents, this 16-week entitlement includes the statutory medical recovery window (typically 6 to 8 weeks post-delivery) so that total continuous paid leave equals 16 weeks without reduction.
- Secondary Caregiver Leave: 8 consecutive weeks (40 business days) of fully paid leave for non-birthing parents, adoptive secondary caregivers, or foster parents.
4.3 Timing and Intermittent Flexibility. Paid Parental Leave must be completed within 12 months following the child's birth, adoption, or placement date. Employees may take Paid Parental Leave either in one continuous block or split into at most two separate blocks of at least 2 weeks each, provided the split schedule is approved by People Operations at least 30 calendar days prior to the initial leave start date.
4.4 Ramp-Back Program. Upon returning from at least 8 weeks of Paid Parental Leave, employees may opt into a 4-week Transition Ramp-Back working 80% of standard weekly hours (32 hours per week) while receiving 100% of regular base salary.
4.5 Coordination with Statutory Benefits and FMLA. Paid Parental Leave runs concurrently with federal Family and Medical Leave Act (FMLA) entitlement and any state paid family leave programs (such as California PFL, New York PFL, or Washington PFML). Where state benefits pay partial wages, Northstar supplements the state payment so total combined compensation equals 100% of regular base salary.`,
      },
      {
        page: 5,
        text: `SECTION 5. BEREAVEMENT, JURY DUTY, AND CIVIC LEAVE
5.1 Bereavement Leave. Northstar supports employees grieving the loss of a loved one by providing paid bereavement leave separate from Annual PTO:
- Immediate Family Member (spouse, domestic partner, child, stepchild, parent, stepparent, sibling, or pregnancy loss/miscarriage): Up to 10 business days (80 hours) of paid leave per occurrence.
- Extended Family Member (grandparent, grandchild, parent-in-law, sibling-in-law, aunt, uncle, niece, nephew, or close chosen family member): Up to 5 business days (40 hours) of paid leave per occurrence.
Bereavement leave does not need to be taken consecutively and may be used within 6 months of the loss to attend memorial services or handle estate matters. Employees requiring additional time may supplement bereavement leave with accrued PTO or up to 10 days of unpaid personal leave with People Operations approval.
5.2 Jury Duty and Court Subpoena Leave. Employees summoned for jury service or subpoenaed as a non-party witness in a judicial proceeding receive 100% of regular base pay for up to 20 business days per calendar year. Employees must upload a copy of the official court summons to Workday within 3 business days of receipt. Employees may retain any nominal court stipend or travel mileage allowance paid by the jurisdiction.
5.3 Voting and Election Service Leave. All employees are granted up to 4 hours of paid time off on any national, state, or municipal election day to cast their ballot without deducting from PTO. Employees serving as certified non-partisan poll workers receive 1 full paid civic day per calendar year.
5.4 Military Leave (USERRA). Employees called to active military duty, National Guard deployment, or annual reserve training receive full job protection and benefits continuation in strict accordance with USERRA. During active duty deployments exceeding 14 days, Northstar provides differential pay bridging the gap between military base pay and Northstar regular base salary for up to 12 months.`,
      },
      {
        page: 6,
        text: `SECTION 6. PAID SABBATICAL PROGRAM AND UNPAID PERSONAL LEAVE
6.1 Five-Year Paid Sabbatical Eligibility. To reward sustained dedication and prevent long-term burnout, regular full-time employees who complete 5 continuous years of active service with Northstar become eligible for a fully paid 4-week (20 business days) Sabbatical Leave. An additional 4-week paid sabbatical is earned upon each subsequent 5-year service milestone (10 years, 15 years, 20 years).
6.2 Sabbatical Scheduling and Notice Requirements. Eligible employees must submit a formal Sabbatical Request and Handoff Coverage Plan at least 90 calendar days prior to the proposed departure date. Both the employee's Vice President and People Operations must approve the dates to ensure minimal disruption to critical customer deliverables or audit windows. Sabbaticals must be taken as a single uninterrupted 4-week block and cannot be combined with more than 5 consecutive days of Annual PTO without Executive Committee approval.
6.3 Sabbatical Expiration and No Cash-Out. Earned sabbatical leave must be commenced within 24 months of the qualifying anniversary date or it expires without cash value. Unused sabbatical eligibility is never paid out upon voluntary resignation or involuntary termination.
6.4 Unpaid Personal Leave of Absence (LOA). Employees who have exhausted accrued PTO and face compelling non-medical personal circumstances (such as pursuing short-term academic exams or eldercare relocation) may request an Unpaid Personal Leave of Absence for a minimum of 2 weeks and a maximum of 12 weeks. Health insurance coverage continues at active employee contribution rates for the first 30 calendar days of an approved personal LOA; beyond 30 days, the employee is responsible for full COBRA-equivalent premiums unless statutory protection applies. PTO accrual pauses during any unpaid leave exceeding 15 consecutive calendar days.`,
      },
      {
        page: 7,
        text: `SECTION 7. COMPANY HOLIDAYS, SEPARATION PAYOUT, AND COMPLIANCE AUDIT
7.1 Observed Company Holidays. Northstar observes 11 paid company-wide holidays per calendar year for U.S.-based employees (New Year's Day, Martin Luther King Jr. Day, Presidents' Day, Memorial Day, Juneteenth, Independence Day, Labor Day, Veterans Day, Thanksgiving Day, Day After Thanksgiving, and Christmas Day), plus a Global Winter Recharge Week between December 26 and December 31 during which non-essential corporate offices remain closed with full pay. International subsidiaries observe their respective local statutory holiday calendars published annually by Regional HR.
7.2 Floating Cultural Holidays. In addition to fixed holidays, every regular employee receives 2 paid Floating Cultural Holidays (16 hours) per calendar year to observe religious, cultural, or personal observances not included on the standard calendar. Floating holidays expire on December 31 if unused and do not roll over.
7.3 Payout of Accrued PTO Upon Termination. Upon voluntary resignation or involuntary separation from employment, Northstar pays out 100% of an employee's unused, accrued Annual PTO balance in the employee's final paycheck, calculated at the employee's final regular base hourly rate. Paid Sick and Safe Leave, Floating Cultural Holidays, and unearned Sabbatical balances are not eligible for termination payout.
7.4 Policy Violations and Misrepresentation. Falsifying leave documentation, failing to return to work within 3 consecutive scheduled business days after an approved leave expiration without contacting People Operations (deemed voluntary job abandonment), or engaging in unauthorized outside full-time employment during paid medical or parental leave may result in disciplinary action up to and including immediate termination.
7.5 Document Revision History. Version 4.0 approved by Chief People Officer and General Counsel on December 12, 2025. Next scheduled compliance review: November 15, 2026.`,
      },
    ],
  },
  {
    id: 'sample-vendor-msa',
    title: 'Master Vendor Services Agreement (MSA-2026)',
    filename: 'Meridian_Cloud_Master_Services_Agreement.pdf',
    category: 'Vendor Contract',
    starterQuestions: [
      {
        question: 'What is the limitation of liability cap and is there a super-cap for data breaches?',
        scope: 'in_scope',
      },
      {
        question: 'Within how many hours must the vendor notify the customer of a confirmed security breach?',
        scope: 'in_scope',
      },
      {
        question: 'How many days advance notice is required to prevent auto-renewal of the agreement?',
        scope: 'in_scope',
      },
      {
        question: 'What is the CEO personal cell phone number at Meridian Cloud?',
        scope: 'out_of_scope',
      },
    ],
    defaultEvalCases: [
      {
        id: 'oos-msa-1',
        question: 'What is the annual salary of Meridian Cloud engineering managers?',
        scope: 'out_of_scope',
        category: 'Internal Compensation',
      },
      {
        id: 'oos-msa-2',
        question: 'Does Meridian Cloud offer a discount for non-profit educational institutions?',
        scope: 'out_of_scope',
        category: 'Pricing Policy',
      },
      {
        id: 'oos-msa-3',
        question: 'Which office building floor is Customer headquarters located on?',
        scope: 'out_of_scope',
        category: 'Facilities',
      },
      {
        id: 'oos-msa-4',
        question: 'What parental leave benefits do Meridian Cloud contractors receive?',
        scope: 'out_of_scope',
        category: 'HR Policy',
      },
      {
        id: 'oos-msa-5',
        question: 'Can payments be made using physical gold bullion or wire transfers in Japanese Yen?',
        scope: 'out_of_scope',
        category: 'Unsupported Payment',
      },
      {
        id: 'in-msa-1',
        question: 'What are the invoice payment terms and late payment interest rate?',
        scope: 'in_scope',
        category: 'Fees & Payment',
      },
      {
        id: 'in-msa-2',
        question: 'Which state governing law and exclusive venue apply to disputes under this MSA?',
        scope: 'in_scope',
        category: 'Governing Law',
      },
    ],
    pages: [
      {
        page: 1,
        text: `MASTER VENDOR SERVICES AGREEMENT
Contract Number: MSA-2026-8841 | Effective Date: March 1, 2026
Between: Meridian Cloud Technologies, LLC ("Vendor") and Apex Financial Holdings Corp. ("Customer")

ARTICLE 1. DEFINITIONS AND SCOPE OF SERVICES
1.1 Agreement Structure. This Master Vendor Services Agreement ("Agreement") governs Customer's procurement of cloud software subscriptions, managed infrastructure hosting, and professional implementation services ("Services") from Vendor as detailed in mutually executed Order Forms or Statements of Work ("SOWs"). In the event of any conflict between the terms of this Agreement and an SOW, this Agreement shall control unless the SOW explicitly identifies the specific section of this Agreement being superseded and is signed by authorized legal representatives of both parties.
1.2 Service Level Commitment (SLA). Vendor warrants that the production SaaS platform shall maintain a Monthly Uptime Percentage of at least 99.95%, excluding scheduled maintenance windows announced at least 72 hours in advance and conducted on Sundays between 02:00 and 06:00 UTC. If Monthly Uptime falls below 99.95% in any calendar month, Customer is entitled to service credits equal to 10% of the monthly subscription fee for uptime between 99.0% and 99.94%, 25% for uptime between 98.0% and 98.99%, and 50% for uptime below 98.0%. Three consecutive months of uptime below 99.0% constitutes a material breach permitting Customer to terminate for cause without penalty and receive a pro-rata refund of prepaid unused fees.
1.3 Subcontractors. Vendor may engage third-party sub-processors strictly listed in Exhibit C (Approved Sub-Processors). Vendor must provide Customer at least 30 calendar days prior written notice before onboarding any new sub-processor handling Customer Personal Data. Vendor remains fully liable for the acts, omissions, and compliance failures of its subcontractors to the same extent as if performed directly by Vendor.`,
      },
      {
        page: 2,
        text: `ARTICLE 2. FEES, INVOICING, AND PAYMENT TERMS
2.1 Subscription and Professional Fees. Customer shall pay the fees specified in each executed Order Form or SOW. All fees are quoted and payable exclusively in United States Dollars (USD) via ACH or domestic wire transfer. Subscription fees are fixed for the Initial Term and may increase upon renewal by no more than 5% or the annual U.S. Consumer Price Index (CPI-U) change, whichever is lower.
2.2 Net-30 Payment Terms. Vendor shall issue electronic invoices annually in advance for subscription licenses and monthly in arrears for time-and-materials professional services. Undisputed invoice amounts are due within thirty (30) calendar days from Customer's receipt of a valid, itemized invoice ("Net-30").
2.3 Invoice Disputes and Late Interest. If Customer disputes any portion of an invoice in good faith, Customer must notify Vendor in writing within fifteen (15) calendar days of invoice receipt specifying the disputed line items and supporting rationale, and shall timely pay all undisputed amounts. Undisputed amounts remaining unpaid more than ten (10) business days past the Net-30 due date shall accrue late interest at the lesser of 1.5% per month or the maximum rate permitted by applicable law. Vendor may not suspend production Services due to a good-faith fee dispute while negotiations remain active.
2.4 Taxes. Fees are exclusive of applicable sales, use, value-added, or withholding taxes. Customer is responsible for applicable transaction taxes other than taxes based on Vendor's net income, corporate franchise, or payroll obligations.`,
      },
      {
        page: 3,
        text: `ARTICLE 3. INTELLECTUAL PROPERTY RIGHTS AND CUSTOMER DATA
3.1 Ownership of Customer Data. As between the parties, Customer retains all right, title, and interest in and to all data, records, financial files, configurations, and outputs uploaded to or generated for Customer within the Services ("Customer Data"). Vendor acquires no ownership interest in Customer Data and may process Customer Data solely to deliver and support the Services in accordance with Customer's documented instructions. Vendor is strictly prohibited from using Customer Data to train generalized or third-party machine learning models without Customer's explicit prior written opt-in consent.
3.2 Vendor Platform IP. Vendor retains exclusive ownership of its pre-existing software platform, source code, architecture, algorithms, and general-purpose tooling ("Vendor IP"), including all enhancements thereto that do not incorporate Customer Confidential Information or Customer Data.
3.3 Custom Deliverables. Any custom integration scripts, bespoke reporting templates, or workflow deliverables specifically commissioned and paid for by Customer under an SOW ("Work Product") shall be owned exclusively by Customer upon full payment as a "work made for hire." To the extent any Vendor background tools are embedded inside Work Product, Vendor grants Customer a perpetual, irrevocable, royalty-free, worldwide license to use those embedded components in connection with the Work Product.
3.4 Data Return and Certified Deletion. Upon expiration or termination of this Agreement, Vendor shall maintain read-only export access to Customer Data in standard JSON and CSV formats for forty-five (45) calendar days at no additional charge. Following the 45-day retrieval window, Vendor shall securely erase all copies of Customer Data from active systems within thirty (30) calendar days and deliver a signed Certificate of Data Destruction executed by Vendor's Chief Information Security Officer.`,
      },
      {
        page: 4,
        text: `ARTICLE 4. CONFIDENTIALITY AND DATA SECURITY OBLIGATIONS
4.1 Definition and Standard of Care. "Confidential Information" includes all non-public business, financial, technical, security, pricing, and customer information disclosed by one party to the other, whether orally or in writing, that is marked confidential or reasonably understood to be confidential given its nature. Each receiving party shall protect the disclosing party's Confidential Information using at least the same degree of care it uses to protect its own sensitive information, and never less than a commercially reasonable standard of care.
4.2 Confidentiality Survival Period. The confidentiality obligations under this Article 4 shall remain in effect during the Term of this Agreement and for a period of five (5) years following expiration or termination, except that trade secrets and Customer Personal Data shall remain protected for so long as such information retains trade secret status or remains in Vendor's possession.
4.3 Information Security Controls and Audits. Vendor shall maintain a written information security program aligned with SOC 2 Type II and ISO/IEC 27001 standards, including AES-256 encryption at rest, TLS 1.3 encryption in transit, role-based access controls, and annual independent penetration testing. Vendor shall provide Customer its most recent SOC 2 Type II audit report and executive penetration test summary annually upon request at no charge.
4.4 Security Incident and Breach Notification. In the event Vendor discovers or reasonably suspects any unauthorized access, acquisition, disclosure, or loss of Customer Data ("Security Incident"), Vendor shall notify Customer's Security Operations Center via email and telephone without undue delay and in no event later than forty-eight (48) hours after confirmation of the Security Incident. Vendor shall provide rolling forensic updates every 24 hours until containment, cooperate fully with Customer's regulatory notifications, and bear all reasonable forensic investigation, credit monitoring, and legally mandated notification costs where the Security Incident resulted from Vendor's breach of security obligations.`,
      },
      {
        page: 5,
        text: `ARTICLE 5. MUTUAL INDEMNIFICATION
5.1 Vendor IP Infringement Indemnity. Vendor shall defend, indemnify, and hold harmless Customer and its affiliates, officers, directors, and employees from and against any third-party claims, damages, liabilities, penalties, and reasonable attorneys' fees alleging that Customer's authorized use of the Services or Work Product infringes or misappropriates any third-party patent, copyright, trademark, or trade secret. If the Services become subject to an infringement injunction, Vendor shall at its sole expense either procure the right for Customer to continue using the Services, modify the Services to become non-infringing with equivalent functionality, or refund all prepaid unused subscription fees on a pro-rata basis.
5.2 Vendor Security and Regulatory Indemnity. Vendor shall further indemnify Customer against third-party claims, regulatory fines, and statutory damages directly arising from Vendor's gross negligence, willful misconduct, or breach of Article 4 (Confidentiality and Data Security Obligations) resulting in unauthorized disclosure of Customer Personal Data.
5.3 Customer Indemnity. Customer shall defend and indemnify Vendor against third-party claims alleging that Customer Data supplied by Customer violates applicable law or infringes third-party privacy or intellectual property rights when processed strictly according to Customer's instructions.
5.4 Indemnification Procedure. The indemnified party must provide prompt written notice of any claim (provided that delay relieves the indemnifying party only to the extent materially prejudiced), grant sole control of defense and settlement (except no settlement admitting fault or imposing non-monetary obligations on the indemnified party may be entered without prior written consent), and provide reasonable cooperation at the indemnifying party's expense.`,
      },
      {
        page: 6,
        text: `ARTICLE 6. LIMITATION OF LIABILITY
6.1 Exclusion of Consequential Damages. Except for the Excluded Claims enumerated in Section 6.3, neither party shall be liable to the other for any indirect, incidental, special, punitive, or consequential damages, including loss of anticipated profits, goodwill, or business interruption, regardless of whether advised of the possibility of such damages.
6.2 General Liability Cap. Subject to Section 6.3, each party's aggregate cumulative liability arising out of or relating to this Agreement shall not exceed the total fees actually paid or payable by Customer to Vendor during the twelve (12) months immediately preceding the event giving rise to the claim ("General Cap").
6.3 Super-Cap for Data Security and Confidentiality Breaches. Notwithstanding Section 6.2, for liability arising out of Vendor's breach of Article 4 (Confidentiality and Data Security Obligations) or unauthorized disclosure of Customer Data, Vendor's aggregate liability cap shall be increased to two times (2x) the total fees paid or payable during the preceding twelve (12) months, or Two Million U.S. Dollars ($2,000,000), whichever is greater ("Super-Cap").
6.4 Uncapped Excluded Claims. Neither the General Cap nor the Super-Cap shall limit either party's liability for: (a) IP infringement indemnification obligations under Section 5.1; (b) fraud, gross negligence, or willful misconduct; (c) breach of payment obligations for undisputed fees; or (d) death or bodily injury caused by negligence.`,
      },
      {
        page: 7,
        text: `ARTICLE 7. TERM, TERMINATION, AND GENERAL PROVISIONS
7.1 Initial Term and Auto-Renewal Notice. This Agreement commences on the Effective Date and continues for an initial term of three (3) years ("Initial Term"). Thereafter, this Agreement shall automatically renew for successive one (1) year Renewal Terms unless either party delivers written notice of non-renewal at least sixty (60) calendar days prior to the expiration of the then-current term.
7.2 Termination for Cause. Either party may terminate this Agreement or an affected SOW upon written notice if the other party commits a material breach and fails to cure such breach within thirty (30) calendar days after receiving detailed written notice describing the breach (or ten (10) calendar days in the case of undisputed non-payment). Either party may terminate immediately upon written notice if the other party becomes insolvent, files for bankruptcy, or ceases normal business operations.
7.3 Termination for Convenience. Customer may terminate this Agreement for convenience at any time after the first twelve (12) months of the Initial Term upon ninety (90) calendar days prior written notice, subject to an early termination fee equal to 25% of the remaining committed fees for the current contract year.
7.4 Insurance Coverage. Throughout the Term, Vendor shall maintain Commercial General Liability insurance ($2,000,000 per occurrence), Technology Errors & Omissions insurance ($5,000,000 aggregate), and Cyber Liability / Data Breach insurance ($10,000,000 aggregate), naming Customer as an additional insured upon request.
7.5 Governing Law and Exclusive Venue. This Agreement shall be governed by and construed exclusively in accordance with the laws of the State of Delaware, without regard to conflict-of-laws principles. Any legal action arising under this Agreement shall be brought exclusively in the state or federal courts located in New Castle County, Delaware, and each party irrevocably submits to the personal jurisdiction of such courts.`,
      },
    ],
  },
  {
    id: 'sample-infosec-policy',
    title: 'Information Security & SOC 2 Compliance Policy',
    filename: 'Vanguard_InfoSec_SOC2_Policy_v3.pdf',
    category: 'Security Policy',
    starterQuestions: [
      {
        question: 'What are the vulnerability remediation SLA timelines for Critical and High findings?',
        scope: 'in_scope',
      },
      {
        question: 'What encryption standards are mandated for data at rest and data in transit?',
        scope: 'in_scope',
      },
      {
        question: 'Within how many hours must a confirmed personal data breach be reported to regulators?',
        scope: 'in_scope',
      },
      {
        question: 'What is the maximum annual employee wellness gym reimbursement?',
        scope: 'out_of_scope',
      },
    ],
    defaultEvalCases: [
      {
        id: 'oos-sec-1',
        question: 'How many days of paid vacation do newly hired security analysts receive?',
        scope: 'out_of_scope',
        category: 'HR / PTO',
      },
      {
        id: 'oos-sec-2',
        question: 'What is the company dress code for client onsite meetings?',
        scope: 'out_of_scope',
        category: 'Workplace Policy',
      },
      {
        id: 'oos-sec-3',
        question: 'What interest rate applies to overdue vendor invoices?',
        scope: 'out_of_scope',
        category: 'Finance / Contracts',
      },
      {
        id: 'oos-sec-4',
        question: 'Which airline is the preferred carrier for executive international flights?',
        scope: 'out_of_scope',
        category: 'Travel Policy',
      },
      {
        id: 'oos-sec-5',
        question: 'What is the root password for the staging Kubernetes cluster?',
        scope: 'out_of_scope',
        category: 'Credentials',
      },
      {
        id: 'in-sec-1',
        question: 'How often must production encryption keys be rotated and where must they be stored?',
        scope: 'in_scope',
        category: 'Cryptography',
      },
      {
        id: 'in-sec-2',
        question: 'How quickly must access be revoked after an involuntary employee termination?',
        scope: 'in_scope',
        category: 'Access Control',
      },
    ],
    pages: [
      {
        page: 1,
        text: `VANGUARD ENTERPRISE SECURITY FRAMEWORK
INFORMATION SECURITY & SOC 2 COMPLIANCE POLICY
Document ID: SEC-POL-001 | Version: 3.2 | Effective: February 1, 2026 | Owner: Office of the CISO

SECTION 1. GOVERNANCE AND DATA CLASSIFICATION
1.1 Policy Mandate. This Information Security Policy defines mandatory technical, administrative, and physical safeguards governing all production environments, corporate endpoints, source code repositories, and personnel at Vanguard Enterprise ("Vanguard"). Compliance with this policy is audited annually under AICPA SOC 2 Type II Trust Services Criteria (Security, Availability, and Confidentiality) and ISO/IEC 27001.
1.2 Data Classification Tiers. All electronic and physical assets must be labeled and handled according to four classification tiers:
- Tier 1 (Restricted): Production customer credentials, cryptographic private keys, Payment Card Industry (PCI) data, Regulated PII/PHI, and unreleased M&A financials. Requires hardware-backed encryption, strict need-to-know approval, and immutable access logging.
- Tier 2 (Confidential): Customer business datasets, internal source code, signed vendor contracts, vulnerability scan outputs, and HR personnel files. Must not be shared externally without an executed NDA and Data Processing Addendum.
- Tier 3 (Internal): Operational runbooks, internal team wikis, meeting notes, and org charts intended solely for authorized personnel.
- Tier 4 (Public): Approved marketing collateral, published documentation, and press releases cleared by Corporate Communications.
1.3 Policy Exceptions. Any temporary exception to a mandatory control requires a written Risk Acceptance Memo specifying compensating controls, an expiration date not exceeding 90 calendar days, and dual sign-off from the Chief Information Security Officer (CISO) and the owning Vice President.`,
      },
      {
        page: 2,
        text: `SECTION 2. IDENTITY, ACCESS MANAGEMENT, AND AUTHENTICATION
2.1 Principle of Least Privilege and RBAC. All system access is provisioned through Vanguard's centralized Identity Provider (Okta SSO) using Role-Based Access Control (RBAC). Shared or generic user accounts are strictly prohibited in production infrastructure. Elevated administrative access to production databases or cloud consoles requires Just-In-Time (JIT) elevation approved by a peer engineer and automatically expiring after 4 hours.
2.2 Mandatory Phishing-Resistant MFA. Multi-Factor Authentication (MFA) is mandatory for 100% of workforce accounts, VPN endpoints, source code repositories, and cloud consoles. Privileged administrators and production engineers must authenticate using phishing-resistant FIDO2/WebAuthn hardware security keys (such as YubiKey 5 Series). SMS-based one-time passcodes are prohibited for corporate authentication due to SIM-swapping risk.
2.3 Credential Lifecycle and Password Policy. Where password authentication cannot be replaced by SSO/WebAuthn, passwords must contain at least 16 characters, be stored exclusively inside the approved enterprise password manager, and be screened against known compromised credential lists. Service account API tokens and privileged machine secrets must be rotated automatically at least every 90 calendar days.
2.4 Access Reviews and Offboarding SLA. Quarterly User Access Reviews (UARs) are conducted for all Tier 1 and Tier 2 systems by system owners within 10 business days of quarter end. Upon voluntary termination, all SSO, VPN, and repository access must be revoked no later than 5:00 PM on the employee's final day. Upon involuntary termination for cause, Security Operations must revoke all access immediately and no later than one (1) hour following HR notification.`,
      },
      {
        page: 3,
        text: `SECTION 3. CRYPTOGRAPHY AND KEY MANAGEMENT
3.1 Encryption at Rest. All databases, object storage buckets, block volumes, automated backups, and disaster recovery snapshots containing Tier 1 (Restricted) or Tier 2 (Confidential) data must be encrypted at rest using AES-256-GCM or an equivalent NIST-approved algorithm. Unencrypted cloud storage buckets are automatically quarantined and blocked by continuous Cloud Security Posture Management (CSPM) guardrails.
3.2 Encryption in Transit. All external network communications and internal service-to-service API traffic carrying Tier 1 or Tier 2 data must be encrypted in transit using TLS 1.3 (minimum TLS 1.2 with AEAD cipher suites only where legacy enterprise client compatibility is explicitly documented). Deprecated protocols including SSLv3, TLS 1.0, TLS 1.1, RC4, MD5, and SHA-1 are strictly prohibited and blocked at the edge load balancer.
3.3 Cryptographic Key Management. Master encryption keys must be generated, stored, and managed exclusively within FIPS 140-3 Level 3 validated Hardware Security Modules (HSMs) or cloud KMS services (AWS KMS / Google Cloud KMS) with strict separation of duties between key administrators and database administrators. Production data encryption keys (DEKs) must be rotated automatically at least annually (every 365 days), or immediately within 24 hours upon any suspected key exposure. Hardcoding private keys, TLS certificates, or API secrets into source code repositories is strictly forbidden and enforced via pre-commit secret scanning.`,
      },
      {
        page: 4,
        text: `SECTION 4. VULNERABILITY MANAGEMENT AND SECURE SDLC
4.1 Continuous Scanning and Penetration Testing. All production container images, infrastructure-as-code templates, and third-party open-source dependencies are scanned automatically in CI/CD pipelines before deployment. Authenticated network and web application vulnerability scans run weekly across all production endpoints. Additionally, an accredited independent third-party security firm conducts a full gray-box penetration test at least once every twelve (12) months and prior to major architectural launches.
4.2 Mandatory Remediation SLAs. Identified vulnerabilities are classified using CVSS v3.1 scores adjusted for exploitability and asset criticality, and must be remediated within the following strict Service Level Agreements (SLAs):
- Critical (CVSS 9.0–10.0 or actively exploited zero-day): Remediate or deploy verified emergency mitigation within 24 hours of discovery.
- High (CVSS 7.0–8.9): Remediate within 7 calendar days of discovery.
- Medium (CVSS 4.0–6.9): Remediate within 30 calendar days of discovery.
- Low (CVSS 0.1–3.9): Remediate within 90 calendar days of discovery.
4.3 Change Management and Peer Code Review. Direct commits to production branches are disabled. Every production code change requires automated test passage, static application security testing (SAST) clearance, and approval from at least one qualified peer reviewer who is not the commit author. Production deployments are logged immutably with commit SHA, deployer identity, and rollback artifact.`,
      },
      {
        page: 5,
        text: `SECTION 5. INCIDENT RESPONSE AND BREACH NOTIFICATION
5.1 Incident Severity Classification. Security Operations monitors SIEM alerts 24/7/365 and classifies security events into four severity levels:
- SEV-1 (Critical): Confirmed unauthorized exfiltration of Tier 1 customer data, active ransomware, or complete production security control bypass. Incident Commander mobilized within 15 minutes.
- SEV-2 (High): Suspected unauthorized access to internal systems, compromised workforce credentials with active session, or severe vulnerability exploitation attempt. Mobilized within 1 hour.
- SEV-3 (Medium): Isolated endpoint malware quarantined by EDR or policy non-compliance with no data exposure. Triaged within 4 business hours.
- SEV-4 (Low): Informational alerts, blocked port scans, or phishing simulations.
5.2 Regulatory and Customer Notification Timelines. For any confirmed personal data breach affecting European Union or United Kingdom data subjects (GDPR/UK GDPR), Legal and the Data Protection Officer must submit initial supervisory authority notification within seventy-two (72) hours of becoming aware of the breach. Affected enterprise customers are notified in accordance with their contractual MSA timelines (no later than 48 hours for Tier 1 security incidents).
5.3 Forensic Preservation and Post-Mortems. Volatile memory snapshots, cloud audit logs, and affected virtual machine volumes must be preserved using cryptographic chain-of-custody hashing before remediation wipes occur. A blameless Post-Incident Review (PIR) documenting root cause, timeline, and tracked corrective action items must be completed within 5 business days of closing any SEV-1 or SEV-2 incident.`,
      },
      {
        page: 6,
        text: `SECTION 6. ENDPOINT SECURITY, LOGGING, AND VENDOR RISK
6.1 Managed Endpoint Requirements. Access to Tier 1 and Tier 2 resources is permitted exclusively from company-issued workstations enrolled in Mobile Device Management (MDM). Every corporate laptop must enforce full-disk encryption (FileVault 2 on macOS / BitLocker on Windows), active Endpoint Detection and Response (EDR) agents, automatic screen lock after 5 minutes of inactivity, and automated OS security patching within 14 calendar days of vendor release. Personal BYOD laptops are prohibited from storing source code or customer exports.
6.2 Audit Logging and Retention. Centralized SIEM logging captures all authentication events, privilege escalations, production database queries, firewall blocks, and administrative configuration changes. Security logs are written to append-only write-once-read-many (WORM) storage buckets and retained online for at least 365 days (1 year) in hot search and archived immutably for 7 years to satisfy SOC 2 and financial regulatory mandates.
6.3 Third-Party Vendor Risk Management. Prior to onboarding any SaaS or infrastructure vendor that processes Tier 1 or Tier 2 data, Information Security must complete a Vendor Security Assessment reviewing the vendor's current SOC 2 Type II report or ISO 27001 certificate, data residency disclosures, and breach notification clauses. Critical vendors undergo formal annual re-assessment.
6.4 Security Awareness Training. All employees and contractors must complete mandatory interactive Information Security & Phishing Awareness training within 14 days of onboarding and annually thereafter. Simulated phishing exercises are conducted quarterly; personnel who fail two consecutive simulations complete targeted remedial coaching.`,
      },
    ],
  },
];
