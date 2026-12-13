# Privacy versus security

!!! objectives "What you'll learn"
    By the end of this page, you should be able to:

    - Distinguish privacy from security, and explain how each depends on the other.
    - Identify PII, indirect data and metadata.
    - Summarise what GDPR, HIPAA and similar laws require of developers.
    - Apply data minimisation and split responsibility between frontend and backend.

!!! question "Start with a problem"
    Your app stores students' phone numbers encrypted and access-controlled. Then it uses them to send marketing messages the students never agreed to. Nothing was hacked, so was anything wrong?

    Yes: that is a privacy problem, not a security one. This page separates the two.

---

## Two different questions

**Privacy** asks *who should have this data, and for what?* It is a person's right to control what is collected about them, who sees it and how it is used. It is a legal and ethical idea as much as a technical one.

**Security** asks *how do we stop anyone else getting it?* It is the set of technical measures (access control, encryption, monitoring) that protect data from theft, tampering and loss.

| | Privacy | Security |
|---|---|---|
| Protects | People | Data and systems |
| Main threat | Over-collection, misuse, profiling | Attackers, breaches, malware |
| Mostly | Legal and ethical | Technical and operational |
| Example laws and standards | GDPR, India's DPDPA, HIPAA | PCI-DSS, ISO 27001 |
| Can fail even when the other holds | Selling data legally is a privacy failure with no breach | Stolen data that was well encrypted is a breach with little privacy harm |

So you can have a security breach without a privacy violation, and a privacy violation without any breach. As a developer you are responsible for both: you decide what your app collects, and how well it is protected. Build with **privacy by design** (collect little, use it only as promised) and **security by default** (safe settings from day one).

---

## What counts as personal data

**Personally identifiable information (PII)** is any data that identifies a person, alone or combined with other data.

- **Direct identifiers** identify someone on their own: name, email, phone number, Aadhaar or passport number, address, fingerprint or face.
- **Quasi-identifiers** don't identify anyone alone, but do in combination. A well-known study found that ZIP code, birth date and gender together uniquely identify about 87% of Americans.

"Anonymised" data is often easy to re-identify. In 2006 AOL released search logs with names removed, and reporters identified individual users within days from their searches alone. Researchers did the same to the Netflix Prize dataset by matching ratings against public IMDb reviews.

### Three kinds of sensitive data

| Kind | Examples | Why it matters |
|---|---|---|
| **Direct PII** | Passwords, card and bank details, medical records, government IDs | Exposure causes immediate harm: fraud, identity theft, discrimination |
| **Behavioural data** | Pages visited, searches, purchases, location history | Harmless alone, but combined over time it reveals health, religion, politics and routines |
| **Metadata** | Who you messaged and when, IP address, device, login times | Reveals relationships and habits without any content. A former NSA director said: "We kill people based on metadata." |

### What users can ask for

Under GDPR (and similar laws, including India's DPDPA), users can ask to **see** their data, **correct** it, **delete** it, **take a copy** in a machine-readable format, and **object** to uses such as marketing. Your app needs a way to do each of these.

Consent must be **explicit, informed and revocable**. Pre-ticked boxes and "by using this site you agree" banners don't count.

??? info "Deep dive: privacy policies, and how the web became a tracking machine"
    **Laws vs privacy policies.** Laws like GDPR are enforced by regulators, with fines. Privacy policies and EULAs are documents users "agree" to, often without reading them; one study estimated that reading every policy you encounter would take about 76 working days a year. They protect the company legally more than they protect the user.

    **From anonymous to profiled.** The early web was anonymous by default: no accounts, no persistent tracking, just an IP address. Today you are identified across most sites you visit:

    | Mechanism | How it works |
    |---|---|
    | Cookies and supercookies | Persistent identifiers stored in the browser |
    | Device fingerprinting | Browser, OS, screen size, fonts and timezone combine into a near-unique ID, with no cookie needed |
    | Tracking pixels | Invisible 1×1 images that report when an email or page is opened |
    | Cross-site tracking | Ad scripts embedded on thousands of sites follow the same person between them |
    | Behavioural profiling | Purchases, searches and scrolling are used to target ads and recommendations |

    Most "free" services pay for themselves this way: the user's data is the product.

---

## What security covers

Security applies to the whole life of the data, not just to sending it:

| Stage | What to do |
|---|---|
| Collection | HTTPS only; validate input |
| Storage | Encrypt sensitive data; give each service the least access it needs |
| Transmission | TLS 1.2 or newer, with valid certificates |
| Backups | Encrypt them and keep a copy offline |
| Deletion | Make sure deleted data is really gone, including from backups |

In day-to-day development that means:

- **Write secure code.** Validate input, encode output (against XSS), use parameterised queries or an ORM (against SQL injection), and never pass user input to `eval()`. The [OWASP Top 10](https://owasp.org/www-project-top-ten/) is a good checklist.
- **Patch quickly.** Security bugs (CVEs) are found in frameworks and libraries all the time. Keep the OS, server and dependencies updated.
- **Watch for breaches.** Collect logs and alert on unusual activity. Many breaches go unnoticed for months; the sooner you detect one, the less damage it does.

---

## How the two fail apart

### Privacy without security doesn't work

"We collect almost nothing, so we can't have a breach" rarely holds. A useful app (a bank, email, a course portal) must store user data, and anything stored needs protecting. Your users' data can also leak through code you didn't write: analytics scripts, SDKs and third-party APIs.

- **Truecaller:** users who installed the app uploaded their whole contact list, so people who never used the app ended up in its database without consenting.
- **Cambridge Analytica (2018):** about 270,000 people took a Facebook quiz, but Facebook's API let the app collect data on their friends too, about 87 million profiles in total. The data was used for political targeting. The failure was in the API's design, not just in a policy.

### Security without privacy is still a violation

A system can pass every security audit and still violate privacy:

- A platform encrypts everything, then shares behavioural data with advertisers.
- Tracking pixels from ad networks sit on health and banking websites, recording what visitors do there.
- Data brokers combine thousands of sources into profiles of individuals and sell them. This is often legal, and the data is well secured, but the people in it never agreed.

---

## The laws you should know

| Law | Where | What a developer must know |
|---|---|---|
| **GDPR** (2018) | EU residents, wherever your company is | Need a lawful basis to process data; collect only what you need, for a stated purpose; report breaches within **72 hours**; fines up to €20 million or 4% of global turnover |
| **DPDPA** (2023) | India | Consent-based processing, users' rights to access, correct and erase, and duties on organisations to protect data and report breaches |
| **HIPAA** (1996) | US healthcare | Protects health information; requires safeguards and notifying affected people within 60 days of a breach |
| **CCPA / CPRA** | California | Consumers can see, delete and opt out of the sale of their data |
| **COPPA** | US | Extra rules for children under 13 |
| **PCI-DSS** | Worldwide | Rules for anyone handling payment card data |

GDPR fines are real: Meta was fined €1.2 billion in 2023, Amazon €746 million in 2021 and Google €50 million in 2019.

??? info "Deep dive: GDPR's seven principles and a developer's duties"
    GDPR's principles are: lawfulness, fairness and transparency; purpose limitation; data minimisation; accuracy; storage limitation; integrity and confidentiality; and accountability.

    In practice an organisation must turn privacy settings on by default, keep records of what it processes, report breaches within 72 hours, appoint a Data Protection Officer if it processes data at scale, and assess the risk before starting high-risk processing. In some countries individuals, not just companies, can be held liable.

---

## What you can do about it

### Collect less

The best data to protect is data you never collected. Before adding a field, ask what feature needs it. If the answer is "it might be useful later", don't collect it. Delete data when it is no longer needed.

The same app can be built either way. Signal and WhatsApp both encrypt message content, but their designs differ:

| | Signal | WhatsApp |
|---|---|---|
| Data collected | Phone number | Phone number, contacts, usage, device information, IP address |
| Who messages whom | Hidden (sealed sender) | Stored |
| Paid for by | Donations | An advertising-driven parent company |

Because Signal never stores who messages whom, it can't hand that information over, even when legally required to. Minimisation is an architecture decision, not just a policy.

### Enforce security on the server

| Layer | Its job |
|---|---|
| **Frontend** (browser) | Quick validation for the user, secure cookie flags, HTTPS, a Content Security Policy, avoiding DOM-based XSS |
| **Backend** (server) | The real validation, authentication and authorisation, encryption at rest, password hashing, audit logs |

!!! mistake "Common mistake: trusting the frontend"
    Anyone can skip your Vue code and call the API directly with curl or Postman. Frontend checks are for a better experience; every check that protects data must also run on the server.

---

## Summary

!!! takeaways "Remember"
    - **Security** = protecting data from unauthorised access. **Privacy** = using personal data only in ways the person expects and agreed to.
    - You can be secure but not private (well-protected data that is misused), and you can't be private without being secure.
    - PII includes names, emails, phone numbers and IDs. Combinations of "harmless" data (location + time + device) can identify people too.
    - Data minimisation: don't collect what you don't need. Data you never stored can't leak.
    - GDPR gives users rights such as access, correction, deletion and portability, and requires a lawful basis for processing.

**Next:** [Frontend security](02_frontend_security.md).

## Check yourself

Try to answer before opening each answer.

!!! quiz "Question 1"
    Your app stores users' full date of birth only to check they're over 18. What does data minimisation suggest?

    ??? success "Show answer"
        Store only an `is_adult` flag, or the birth year if it's really needed, and not the full date of birth.

!!! quiz "Question 2"
    Give an example of an app that is secure but violates privacy.

    ??? success "Show answer"
        An app with strong encryption and access control that sells users' location history to advertisers without clear consent.

!!! quiz "Question 3"
    A course portal publishes an "anonymised" CSV of quiz scores with names removed but roll-number prefix, city and date of birth kept. Is it anonymous?

    ??? success "Show answer"
        Probably not. Those are quasi-identifiers: combined, they can single out individual students, especially in a small class. Remove or coarsen them (age band instead of date of birth, no city) or publish only aggregate statistics.
