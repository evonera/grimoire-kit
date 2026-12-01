# Requirements: Story Format and Engine Core

## Introduction

Grimoire Kit is a skeleton for building story-driven apps. Everything an app does is described by one JSON story document and executed by a headless, dependency-free engine package. This spec defines the story format, the engine behaviour, and the validation rules. Apps (The Hollow, Exam Dungeon, and any third app) configure the skeleton through data, themes and adapters, never by editing the engine.

## Requirements

### Requirement 1: Single-document story format

**User Story:** As an app author, I want one JSON file that describes my whole story, so that I can build, review and share it without touching engine code.

#### Acceptance Criteria

1. WHEN a story file is loaded THEN the engine SHALL check it against `packages/engine/schema/story.schema.json` and reject structurally invalid documents with a list of diagnostics.
2. THE story document SHALL contain `meta`, `variables` and `nodes`, and MAY contain `speakers` and `assets`.
3. EACH node SHALL declare exactly one exit: `choices`, `next`, or `ending`.
4. THE story format SHALL NOT contain executable code, only data (conditions and effects are structured objects).
5. WHEN `meta.theme` is an object THEN colours SHALL be `#rrggbb`, the font SHALL be one of a fixed list of stacks, and text on background SHALL have a contrast ratio of at least 4.5:1. A text label stays valid and has no effect.
6. WHEN `meta.hud` lists bars THEN each bar SHALL name a declared number variable and a `max` above zero, and the player SHALL draw them only when the app passes no HUD of its own.

### Requirement 2: Deterministic interpreter

**User Story:** As an app developer, I want the engine to behave identically on every run, so that saves, tests and demos are reproducible.

#### Acceptance Criteria

1. WHEN `step()` is called THEN the engine SHALL advance one line, or surface the node's exit, and emit events (`line`, `scene`, `choices`, `ending`).
2. WHEN `choose(index)` is called with an available choice THEN the engine SHALL apply the choice's effects in order and move to the choice's target node.
3. WHEN a choice has an `if` condition that evaluates to false THEN the engine SHALL NOT offer that choice.
4. THE engine SHALL NOT read the clock, generate random numbers or perform I/O; every side effect goes through an adapter.
5. WHEN a node is entered THEN the engine SHALL apply its `onEnter` effects before emitting its first line.

### Requirement 3: Typed variables, conditions and effects

**User Story:** As a story author, I want numeric, boolean and string variables with safe rules, so that choices can matter without breaking the story.

#### Acceptance Criteria

1. THE engine SHALL support `set` and `add` effects, and comparison, `all`, `any` and `not` conditions.
2. WHEN a numeric variable is changed THEN the engine SHALL clamp it to its declared `min` and `max`.
3. WHEN a `set` effect targets a variable declared `constant` THEN validation SHALL report an error.
4. WHEN text contains `{name}` THEN the engine SHALL substitute that variable's current value.

### Requirement 4: Save, load and rollback

**User Story:** As a player, I want to save, resume and undo, so that I never lose progress.

#### Acceptance Criteria

1. WHEN `save()` is called THEN the engine SHALL return a serializable snapshot containing node, line index, variables and history.
2. WHEN a snapshot is loaded THEN the engine SHALL restore a state identical to the saved one.
3. WHEN `rollback(n)` is called THEN the engine SHALL return to the state it had n steps earlier, exactly.
4. THE default save adapter SHALL use localStorage; apps MAY supply other adapters.

### Requirement 5: Warp (start anywhere)

**User Story:** As a developer or demo presenter, I want to start at any node with chosen variables, so that I can test and demonstrate any part of a story quickly.

#### Acceptance Criteria

1. WHEN `start({ nodeId, vars })` is called THEN the engine SHALL begin at that node with variables overridden by `vars`, clamped to their declared ranges.
2. WHEN `nodeId` does not exist THEN the engine SHALL return a diagnostic and SHALL NOT throw.

### Requirement 6: Story validation

**User Story:** As an app author, I want mistakes caught before players see them, so that every story is playable to an ending.

#### Acceptance Criteria

1. THE `validate(story)` function SHALL return diagnostics with `code`, `severity`, optional `nodeId` and a human-readable `message`.
2. THE validator SHALL implement every rule in the design document's rule table (E001 to E013, W001 to W003).
3. WHEN a story has no errors THEN every node SHALL be reachable from `meta.start`, and every node SHALL be able to reach an ending.
4. WHEN a node offers choices THEN at least one choice SHALL have no `if`, so a player can never be soft-locked.
5. Cycles SHALL be allowed (retry loops, hubs) provided E008 does not fire.

### Requirement 7: Story statistics

**User Story:** As an author, I want quick statistics, so that I can judge length and branching.

#### Acceptance Criteria

1. THE `stats(story)` function SHALL return word count, node count, ending count, average branch factor and estimated reading minutes.

### Requirement 8: Engine isolation

**User Story:** As a skeleton maintainer, I want the engine to stay framework-agnostic, so that any app can use it.

#### Acceptance Criteria

1. THE engine package SHALL have zero runtime dependencies.
2. THE engine package SHALL run unchanged in Node and in the browser.
3. APPS SHALL customise behaviour only through theme tokens, asset packs, custom renderers and adapters (save, audio, text speed).
