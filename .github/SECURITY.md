# Security

rental-finder is maintained by one person. Only the latest release gets fixes.

## Reporting a problem

Please report it privately: open the repository's **Security** tab and choose **Report a vulnerability**, or open the [private vulnerability report form](https://github.com/brettyandell/rental-finder/security/advisories/new).

Please do not open a public issue for a security problem. There is no fixed response time; reports are read and answered as soon as the maintainer can.

## What counts

- A way to make the skill send personal details (a home address, a membership number, payment details) to a site, or type them into a form, without the user asking.
- A way to make the skill book, reserve or pay.
- A `report.json` that makes the report generator write script or markup of its own into a report, or write files outside the output folder.
- An installer run that removes or overwrites anything other than the `rental-finder` folder inside the skills folder it was given.

## What does not

- A price, partner or discount in the reference files that has gone out of date. Use the "Out-of-date fact" issue template.
- Problems in the assistants, browsers or sites the skill is used with. Report those to their owners.
