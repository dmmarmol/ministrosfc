# Feature Specification: Sign-in Tokens Kept in Cookies

**Feature Branch**: `040-auth-token-as-cookies`

**Created**: 2026-12-05

**Status**: Draft (baseline, to be refined in a later session)

**Input**: User description: "draft a baseline spec to address the transition of any authorization token from localStorage to cookies. We will work with this in another session"

## Background

Today the sign-in tokens (access token, refresh token) and the signed-in user's details live in the browser's local storage. The page is also rendered on a server before it reaches the browser, and that server never sees local storage: a page load carries cookies, not stored values. Two consequences:

1. Pages that need private data cannot load it while being rendered on the server. The admin players list showed an empty list after a refresh for this reason (spec 039 worked around it for that one page by dropping the private part of the request). The player games list on the admin player edit page still has to load in the browser after the page appears.
2. Any script that runs on the page can read the tokens, so a single injected script could take over a session.

The Google sign-in return also places both tokens in the address of the page it redirects to, where browser history, logs and shared links can keep them.

This feature moves every sign-in token out of local storage and into cookies, so the server can act as the signed-in user and page scripts have less to steal.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Signed-in pages load complete on the first paint (Priority: P1)

An administrator opens or refreshes an admin page that shows private data (players with who invited them, a player's games). The page arrives with its data already in it, without an empty state or a loading flash.

**Why this priority**: it is the reason for the change and removes a class of bugs where a refresh shows "no results".

**Independent Test**: sign in, open `/admin/players` and the player edit page directly (address bar, refresh); the lists are there as soon as the page appears, and the same happens when navigating inside the app.

**Acceptance Scenarios**:

1. **Given** a signed-in administrator, **When** they refresh an admin page that needs private data, **Then** the page shows that data on first display, with no "no results" state first.
2. **Given** a visitor who is not signed in, **When** they open an admin page directly, **Then** they are sent to sign in and no private data is rendered or sent to them.
3. **Given** a signed-in user whose access has expired but whose session is still valid, **When** they load a page, **Then** the page still renders complete, without sending them to sign in.

---

### User Story 2 - Page scripts can no longer read the session (Priority: P1)

A person with a script running on one of the site's pages (an injected script, a compromised dependency) cannot read the user's sign-in tokens.

**Why this priority**: it is the security gain of the change, and it holds for every sign-in method.

**Independent Test**: after signing in, inspect the browser's local storage and the values that page scripts can read: no token is there.

**Acceptance Scenarios**:

1. **Given** a signed-in user, **When** the browser's local storage and session storage are inspected, **Then** neither holds an access token or a refresh token.
2. **Given** a signed-in user, **When** page scripts read the cookies they are allowed to see, **Then** no token is among them. [NEEDS CLARIFICATION: must the page scripts be unable to read the access token as well as the refresh token? Hiding both is safest but changes how the browser sends the token to the API; keeping the access token readable is simpler but leaves it exposed.]
3. **Given** any sign-in method (password, Google), **When** it completes, **Then** no token appears in a page address, history entry or log line.

---

### User Story 2a - Sign in, stay signed in and sign out keep working (Priority: P1)

Everything a person does today with their session keeps working the same way: signing in, staying signed in across reloads and days, being signed out when the session ends or when they choose to, and signing in on several tabs.

**Why this priority**: moving the storage must not make anyone's day worse.

**Independent Test**: sign in, reload, close and reopen the tab, wait for the access to expire, sign out in one tab while another is open; each behaves as it does today.

**Acceptance Scenarios**:

1. **Given** a signed-in user, **When** they reload or reopen the site, **Then** they are still signed in.
2. **Given** a signed-in user whose access has expired, **When** they make a request, **Then** the session is renewed without asking them to sign in again, as today.
3. **Given** a signed-in user, **When** they sign out, **Then** the cookies are removed and the session can no longer be used, in every open tab.
4. **Given** a session that was ended or revoked, **When** its cookies are presented, **Then** the request is refused and the user is sent to sign in.

---

### User Story 3 - People already signed in are not surprised (Priority: P2)

People who are signed in when the change ships (tokens in local storage) are moved to the new storage, or told clearly to sign in once.

**Why this priority**: avoids a confusing mass sign-out, but is a transition concern, not the end state.

**Independent Test**: with a session created before the change, open the site after the change.

**Acceptance Scenarios**:

1. **Given** a browser holding tokens in local storage from before the change, **When** the user opens the site, **Then** either their session continues (tokens moved to cookies and the old values deleted) or they are asked to sign in once, per the decision below, and in no case do old tokens stay in local storage. [NEEDS CLARIFICATION: carry existing sessions over without a new sign-in, or force one sign-in for everybody at release?]

---

### User Story 4 - Google sign-in without tokens in the address (Priority: P2)

A person signing in with Google comes back to the site already signed in, and the tokens never appear in the address of the return page.

**Why this priority**: it closes the one place where tokens are exposed outside storage, but only affects Google sign-in.

**Independent Test**: complete a Google sign-in and inspect the address and history of the return page.

**Acceptance Scenarios**:

1. **Given** a successful Google sign-in, **When** the browser returns to the site, **Then** the user is signed in and the return address carries no token.
2. **Given** a cancelled or failed Google sign-in, **When** the browser returns, **Then** the user sees the same messages as today and no cookie is set.

---

### User Story 5 - Private pages are never kept for offline use (Priority: P2)

The offline support (spec 038) keeps public pages and anonymous answers only. Pages rendered for a signed-in user, now containing private data from the server, must not enter that store.

**Why this priority**: moving private data into server-rendered pages would otherwise break the privacy rule of the offline store.

**Independent Test**: sign in, visit private pages, go offline; private pages are not served from the store and public ones still are.

**Acceptance Scenarios**:

1. **Given** a signed-in user, **When** they visit an admin or other signed-in page, **Then** neither the page nor its data is kept for offline use.
2. **Given** a user who signs out, **When** the stored data is checked, **Then** nothing from their session remains.

---

### Edge Cases

- Cookies are blocked or cleared by the browser: the user is treated as signed out and told how to continue, never shown a blank page.
- The API and the website are on different addresses (local development, hosted environments): sign-in must work in each of them.
- Two tabs renew the session at the same moment: neither is signed out by the other's renewal.
- The session is renewed while a page is being rendered on the server: the browser must receive the renewed values so the next request does not use outdated ones.
- A request made by another site on behalf of a signed-in user (cross-site request): it must not be accepted as the user's action.
- Very large or malformed cookie values, or a cookie from a previous version of the site: ignored and cleaned up, user asked to sign in.
- The user signs in as a different person in the same browser: the earlier person's cookies and cached data never leak to the new session.
- Automated clients that send the token in a request header today (scripts, tests): keep a documented way to work, if still needed.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Sign-in tokens MUST NOT be stored in local storage or session storage by any part of the site, for any sign-in method.
- **FR-002**: The signed-in state MUST be available when a page is rendered on the server, so any page can load private data for the signed-in user before it is shown.
- **FR-003**: A visitor who is not signed in MUST NOT receive private data in a page or in any request answer.
- **FR-004**: The refresh token MUST NOT be readable by page scripts.
- **FR-005**: The access token MUST NOT be readable by page scripts, or the exception MUST be recorded with its reason (see the clarification in User Story 2).
- **FR-006**: Sign-in cookies MUST only travel over secure connections outside local development, and MUST NOT be sent along with requests started by other sites.
- **FR-007**: Signing in, staying signed in across reloads, session renewal and signing out MUST behave as they do today from the user's point of view.
- **FR-008**: Signing out MUST remove the cookies and end the session for every open tab.
- **FR-009**: A session MUST be renewed without asking the user to sign in again while the session is valid, including during a server render, and the renewed values MUST reach the browser.
- **FR-010**: No token MUST appear in a page address, redirect address, history entry or log line, including after a Google sign-in.
- **FR-011**: Existing sessions MUST be handled as decided in User Story 3, and tokens left in local storage MUST be deleted.
- **FR-012**: Requests that change data MUST be protected against being triggered by another site.
- **FR-013**: Pages and data that need sign-in MUST NOT be kept for offline use, and nothing from a session may remain in the offline store after sign out.
- **FR-014**: The user details shown by the site (name, role) MUST be available without being stored in the browser's storage, and MUST NOT include any token.
- **FR-015**: Pages that already load private data in the browser only because the server could not (the player games list on the admin player edit page, any other such page) MUST be reviewed, and each that can load on the server MUST do so.
- **FR-016**: Failures (cookies refused, expired or revoked session, unreachable API) MUST show a clear message and a way to sign in again, never a blank or empty list.

### Key Entities

- **Session**: the signed-in state of one person in one browser: who they are, how long it lasts and whether it has been revoked.
- **Sign-in cookies**: the browser-held values that carry the session to the site and to the API; hold no personal data beyond what identifies the session.
- **Signed-in user details**: name, role and similar data the interface shows, available to the page without being stored in the browser.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After signing in, a check of the browser's local and session storage finds no token (0 tokens), for password and Google sign-in.
- **SC-002**: A refresh of any admin page with private data shows that data on first display in 100% of cases, with no "no results" state.
- **SC-003**: No page address, redirect or log line contains a token in a full sign-in, renewal and sign-out walkthrough (0 occurrences).
- **SC-004**: Users stay signed in across reloads and renewals as before: no increase in unexpected sign-outs after the release.
- **SC-005**: A test script injected into a page cannot read the refresh token (and the access token, per the decision) through any browser API.
- **SC-006**: A signed-in page and its data never appear in the offline store after a walkthrough of the private pages.
- **SC-007**: Signing out in one tab ends the session in the other open tabs within a few seconds of their next action.

## Assumptions

- This is a baseline; the open questions above (what page scripts may read, existing sessions, hosting layout) are to be settled in the next session before planning.
- The sign-in methods stay the same (password and Google); only where the tokens live changes.
- The API and the website may be served from different addresses; whether they share a parent domain in each environment (local, development, production) is to be confirmed, because it decides how cookies reach both. [NEEDS CLARIFICATION: do the website and the API share a parent domain in every environment, or must the website forward API calls so cookies stay on one address?]
- Session lifetime and the renewal rules stay as they are today.
- Automated clients (tests, scripts) may need a header-based way to call the API; whether to keep it is decided later.
- The offline support rules (spec 038) and the settings cookie (`mfc-settings`) keep working unchanged.
