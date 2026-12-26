# language-server/fix-all-code-action Specification

## Purpose

States how the language server declares and answers the `source.fixAll` code action, so that an editor's "Fix all auto-fixable problems" command and fix-on-save find the service's fix-all action.

## Requirements

### Requirement: The server declares and answers source.fixAll

The server SHALL declare `source.fixAll` among its `codeActionKinds`, and SHALL answer a
code action request with the service's fix-all action as a code action of that kind, whose
edit carries the document version, with no diagnostics attached.

#### Scenario: Fix on save

- **WHEN** a client asks for code actions with `only: ["source.fixAll"]` over a document
  with no trailer and no header
- **THEN** it receives one action of kind `source.fixAll` and no `quickfix`
- **AND** its edit adds the header and the trailer

### Requirement: The only filter selects the actions

A kind in `context.only` SHALL match a kind equal to it or beginning with it and a dot.
The server SHALL return `quickfix` actions only when `only` is absent or matches
`quickfix`, and the fix-all action only when `only` matches `source.fixAll`, or when
`only` is absent and the document has a problem that fix-all would fix inside the requested range, by the
service's current diagnostics and not the client's.

#### Scenario: Only quick fixes

- **WHEN** the request has `only: ["quickfix"]`
- **THEN** no `source.fixAll` action is returned and the fix-all is not computed

#### Scenario: The parent kind

- **WHEN** the request has `only: ["source"]`
- **THEN** the fix-all action is returned

#### Scenario: A lightbulb on a line with a fixable problem

- **WHEN** the request has no `only`, its range is on the last line, and the document has
  no trailer
- **THEN** the quick fix **Add trailer** and the fix-all action are both returned

#### Scenario: A client diagnostic that no longer matches

- **WHEN** the request has no `only`, its range is on the line of a fixable problem, and
  the diagnostic it carries differs from the current one in message
- **THEN** the fix-all action is returned

#### Scenario: A lightbulb elsewhere

- **WHEN** the request has no `only` and its range holds only an unresolved pointer
- **THEN** no fix-all action is returned
