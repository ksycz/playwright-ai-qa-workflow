# Bug triage

How a bug is reported, how bad it is (severity) and how soon it is fixed
(priority). Bug reports use the issue form in
[`.github/ISSUE_TEMPLATE/bug.yml`](../.github/ISSUE_TEMPLATE/bug.yml).

Severity and priority are two different questions:

- **Severity** is how much harm the bug does to a visitor. It follows from the
  bug itself, so the reporter can propose it.
- **Priority** is how soon it gets fixed. It depends on the plan and on what
  else is open, so the repo owner sets it at triage.

The ISTQB glossary defines
[severity](https://glossary.istqb.org/en_US/term/severity) as "The degree of
impact that a defect has on the development, testing or operation of a
component or system." and
[priority](https://glossary.istqb.org/en_US/term/priority) as "The level of
importance assigned to a task according to specific criteria." The scales
below are this repo's own.

## Severity

Ranked like the risks in [`test-strategy.md`](test-strategy.md), section 1:
a wrong price or total is worse than a wrong screen with the right numbers.

| Severity | Meaning | Examples in this app |
| --- | --- | --- |
| **S1 Critical** | No visitor can get a correct order, or every order is priced wrong. No workaround. | The page does not load. The adult price is wrong for every ticket (REQ-2.1). No total is shown for any order (REQ-3.5). |
| **S2 Major** | A wrong price or total in one case, or an age wrongly accepted or refused, with no error shown. | The planted bugs: `group-from-9`, no group discount at exactly 8 tickets (REQ-2.5); `child-free-6`, a 6-year-old goes free (REQ-2.2, REQ-2.3); `senior-over-65`, a 65-year-old pays full price (REQ-2.4). An 11th visitor is added (REQ-1.3). Age 121 is accepted (REQ-1.2). |
| **S3 Moderate** | The screen is out of step with the order, but the prices and total are right, or the visitor can work around it. | A refusal message stays after the next visitor is added (REQ-1.5). The typed text is lost after a refused age (REQ-1.6). An empty order shows no "Add visitors to see a price" message (REQ-3.2). |
| **S4 Minor** | Display, wording or accessibility, with the right numbers and the order still usable. | A wrong category label, such as "Adult" for a child whose price is right (REQ-2.3). The total shows the right amount without "Total: " in front (REQ-3.5). |

When a bug fits two rows, take the higher one. A planted bug is rated as if it
had shipped, so its report shows how a real bug would be handled.

## Priority

| Priority | When it is fixed |
| --- | --- |
| **P1** | Now: within 1 working day. Other work stops. |
| **P2** | Within 1 week. |
| **P3** | In the next milestone. |
| **P4** | When there is time, or not at all (the issue says why). |

Severity guides priority but does not set it. An S2 in a rare case can be P3,
and an S4 that every visitor sees, such as a wrong label on every adult
ticket, can be P2.

## Who sets what

| Field | Proposed by | Confirmed or set by | When |
| --- | --- | --- | --- |
| Severity | The reporter, in the form | A person, at triage | Before the bug is worked on |
| Priority | Nobody | The repo owner, a person | At triage |

**Priority is always set by a person, the repo owner, never by an agent**,
even where Claude plays the product owner.

**An AI agent's severity is only a proposal.** A bug filed by an agent keeps
the `needs-triage` label until a person has confirmed or changed its
severity. The same holds for a bug a person files from an agent's analysis.

## Filing a bug

- **In the browser:** open a new issue and pick "Bug report". The form adds
  the `bug` and `needs-triage` labels.
- **By an agent, with `gh issue create` or the API:** the form is not used, so
  the agent must write the same headings in the same order (Summary,
  Requirement, Steps to reproduce, Expected result, Actual result, How often,
  Environment and version, Evidence, Proposed severity, Filed by), set "Filed by" to "AI agent", and add both
  labels with `--label bug --label needs-triage`.

## Triage

A person reads each issue with the `needs-triage` label, then:

1. Checks the steps reproduce the bug and the expected result matches the
   requirement.
2. Confirms or changes the severity, using the scale above.
3. Sets the priority, if they are the repo owner, or asks the repo owner
   to set it.
4. Records the result as described in [`review-log.md`](review-log.md), under
   "Triage confirmation", and removes the `needs-triage` label.
