# Report sharing and lead capture

The report endpoint validates the email and workload list, creates a UUID, and
stores two categories of data:

- `public_data`: workload inputs only, used by the public report and OG image.
- Private columns: email, company, role, and selected lead intent.

After storage succeeds, the API returns a unique `/reports/<uuid>` link. If Resend
is configured, it emails the link. If Resend is missing or delivery fails, the API
still returns the saved link and indicates that email was not sent. If storage fails,
no share URL is returned and no email is attempted.

The public report recomputes headline cost metrics and recommendations from the
stored workload data. It does not expose email, company, role, or lead intent.
Open Graph metadata points to a per-report image route; the image contains no
personal information.

Consultation intent is stored with the report. If `METERLINE_LEADS_EMAIL` is
configured, a private notification is sent after the user's report email succeeds.
Price-drop interest is recorded, but automatic alert delivery is not implemented.
