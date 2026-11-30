## Admin Team and Player Creation with CSV Import

### What will change
- Add a clear choice between creating a shared team account (exactly three players) and an individual player account.
- Add CSV import with example templates, required-column validation, and a summary of successful or failed rows.
- Show generated credentials once after each creation/import and keep existing copy-credentials behavior.
- Keep team and solo-player records distinguishable in the admin participant list and retain admin-only account creation.

### Technical details
- Extend the existing create-user function to validate and provision either account type server-side, including duplicate checks.
- Add a participant-type field to the existing teams records so solo accounts can be listed and managed without a separate registration flow.
- Parse quoted CSV values safely, process rows sequentially, and prevent invalid rows from being submitted.
- Add focused tests for account mode requirements and CSV validation.
