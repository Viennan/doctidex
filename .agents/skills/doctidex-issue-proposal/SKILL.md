---
name: doctidex-issue-proposal
description: Turn an unclear or fragmented request into a reviewed issue proposal with feasibility, impact, conflicts, and meaningful alternatives. Use during the proposed issue status.
---

# Doctidex Issue Proposal

This is a guide, not a script. Use it to clarify the request and its decision boundary before detailed solution design begins.

## Scope

This Skill applies to an issue under the `proposed` status in the repository issue root. The issue-management Skill defines the directory layout and lifecycle. Keep proposal work in the issue package unless the user explicitly authorizes work beyond the proposal.

## Capture and clarify the request

Record the user's original intent, including meaningful constraints, examples, uncertainty, and unresolved wording. Preserve the distinction between what the user explicitly requested and what the agent inferred.

Combine fragmented messages and relevant context into a structured statement of the problem, desired outcome, users or systems affected, constraints, and acceptance signals. Remove ambiguity by stating the interpretations that the proposal relies on. Surface missing facts that could change the direction.

## Analyze feasibility and impact

Assess feasibility at the level needed to decide whether the proposal is worth pursuing. Identify affected user surfaces, domain concepts, architecture, code boundaries, tests, documents, workflows, and compatibility expectations. Read the current design and implementation where they provide evidence.

Call out likely conflicts with existing features, behavior, architecture, domain language, or repository processes. Do not resolve a conflict by silently narrowing the request. State the decision that remains open or the evidence that supports a resolution.

Do not write detailed solution design in this phase. Describe consequences and decision boundaries, not classes, functions, exhaustive validation paths, or implementation sequencing.

## Consider alternatives

Consider a small number of credible alternatives, including the user's apparent direction and a materially different path when current design, implementation state, or established industry practice suggests one. Where evidence supports it, consider a meaningful addition or amendment that strengthens the original direction as well as a distinct alternative. An alternative must change the decision surface or offer a meaningful trade-off. Do not manufacture minor improvements to satisfy a quota.

Explain why each considered alternative may fit or fail the problem, constraints, and impact. Record unresolved alternatives as questions rather than pretending the evidence is stronger than it is.

## Direction approval

By default, present the normalized request, feasibility and impact analysis, conflicts, and alternatives to the user and request confirmation of the direction before moving the issue to `processing`. If the user explicitly directs the work to proceed with a stated direction, treat that instruction as the confirmation and record it in the proposal.

## Review

Before handoff, verify that:

- the proposal preserves the original request and distinguishes inference;
- the problem and desired outcome are coherent and testable at a high level;
- feasibility, impact, and conflicts are explicit;
- alternatives are credible and materially different where included;
- no detailed solution design has leaked into the proposal;
- direction confirmation is recorded or still requested.
