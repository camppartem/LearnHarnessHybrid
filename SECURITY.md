# LearnHarness Hybrid security policy

## Reporting a vulnerability

Do not publish security details, keys, logs or learning records in issues, pull requests or comments.
For Hybrid, use **Security → Report a vulnerability** on [this repository](https://github.com/camppartem/LearnHarnessHybrid/security) if available.
If the button is missing, ask the maintainer to enable private reporting without disclosing the issue.
For issues in the original LearnHarness project, follow the [upstream policy](https://github.com/amosblomqvist/learnharness/security/policy).

A useful report includes:

- the LearnHarness version and your OS;
- what an attacker can do and what they need first (a web page the agent reads, a file the learner opens, network access, and so on);
- steps to reproduce, or a proof of concept;
- any fix or mitigation you have in mind.

## Source version

Hybrid is distributed as source. Include the commit ID when reporting a problem.
No automatic updates or installer releases are provided here.

## Scope

In scope:

- the desktop app (Electron shell, window, and IPC);
- the local API server, whether started by the desktop app or run from source;
- the agent and its tools, including prompt injection from web pages, PDFs, or other content that leads to reading, changing, or sending your data;
- rendered content such as demos, figures, and markdown;
- the update and release pipeline;
- the community catalog and installer, including suspicious or malicious catalog entries.

Out of scope:

- attacks that already require running code as your OS user;
- bugs in third-party model or service providers themselves (report those to the provider);
- automated scanner output without a demonstrated impact on LearnHarness.
