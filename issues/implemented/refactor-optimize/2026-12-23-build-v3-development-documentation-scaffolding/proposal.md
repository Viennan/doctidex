# Build v3 Development and Documentation Scaffolding

## Original request

V3 needs repository guidance for proposal analysis, solution design, authorized implementation, TypeScript development, testing, documentation, and a shared Domain-Driven Design language. The guidance should preserve the issue lifecycle while making phase boundaries and user authorization explicit.

## Problem

The current scaffolding routes issue work and self-maintenance, but it does not define how an unclear request becomes a reviewed proposal, how processing separates solution design from implementation, how TypeScript TDD and test organization should work, or how user and design documentation stay aligned with the implemented product. It also lacks a single operational rule for keeping domain language consistent across artifacts.

## Impact and feasibility

The change affects repository-local Skills, root and scoped agent routing, future TypeScript source guidance, future documentation structure, and issue records. It does not change product behavior or require a runtime dependency. The main compatibility concern is preserving the existing issue directory lifecycle and the default authorization boundary for `implemented` status.

## Direction

The user explicitly requested that these requirements be integrated into the scaffolding. That instruction confirms the direction for processing. The implementation will use separate Skills for proposal work, processing design and implementation, TypeScript development, documentation maintenance, and shared domain language, with small scoped `AGENTS.md` files for `docs/` and `src/` routing.

## Alternatives considered

Keeping all rules in `doctidex-issue-management` would reduce the number of files but would make proposal analysis, implementation authorization, code practices, and documentation rules harder to load selectively. Separate Skills provide clearer triggers and keep each workflow bounded.

Adding a large set of nested `AGENTS.md` files would make local instructions discoverable but would increase mandatory context loading. Two scoped guides at `docs/` and `src/` preserve the flat hierarchy preference while routing the distinct concerns.
