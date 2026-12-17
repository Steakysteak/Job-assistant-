# LinkedIn Discovery Boundaries

This project does not scrape LinkedIn, automate its browser interface, access account cookies/session tokens, or automate likes, messages, searches, or feed navigation.

Supported intake methods:

- Paste post text manually.
- Read notification/job-alert content delivered to the user's own Gmail account, only after enabling Gmail read-only OAuth scope and configuring a narrow Gmail label/query.
- Manually forward relevant notifications into a dedicated Gmail label.
- Add future adapters only for official APIs, RSS feeds, or sources with explicit permission.

Alert emails may omit the full job description or recruiter address. Missing values stay missing; the app never invents contact emails. A LinkedIn URL, when present in notification content, is shown as a manual link for the user to open.

References:

- [LinkedIn User Agreement](https://www.linkedin.com/legal/user-agreement)
- [LinkedIn prohibited software and extensions](https://www.linkedin.com/help/linkedin/answer/a1341387/prohibited-software-and-extensions)
- [LinkedIn API terms](https://developer.linkedin.com/legal)
- [LinkedIn API access overview](https://learn.microsoft.com/en-us/linkedin/shared/authentication/getting-access)