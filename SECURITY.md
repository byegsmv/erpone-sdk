# Security

Report vulnerabilities privately through **Security → Report a vulnerability** on this repository. Do not open a public issue, and do not include real customer data or API keys.

If an API key is exposed, revoke it in the Erpone panel first. Removing it from the code is not enough.

## Rules for contributors

- No keys, tokens, customer data, phone numbers or tax numbers in code, tests, examples or issues.
- Only documented integration endpoints belong here. Platform administration is out of scope.
- `npm run leak-check` must pass. It scans the repository and the exact package contents, and CI runs it on every pull request.
