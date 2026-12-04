# Feature Specification: Installable App (WebAPK) and Install Banner

**Feature Branch**: `038-generate-webapk` (no dedicated git branch; work happens on the current branch)

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Make the existing web app installable as a native app (WebAPK) on Android and iOS devices, and add a dismissible in-app banner on the home screen that invites first-time visitors to install it."

## Clarifications

### Session 2026-12-04

- Q: When offline, should previously visited pages show their data, or only the app shell and an offline message? → A: Pages that are public are kept for offline use; nothing private is ever stored. A visitor offline sees what they had already visited and was public; for anything else (never visited, needs sign-in, signed-in data) the app shows "En este momento no puedes ver datos porque estás sin conexión". (Refines the earlier option C: no per-account cache exists, so there is nothing to clear on sign-out.)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Install the app from a home-screen banner (Priority: P1)

A visitor on a browser that can install the site as an app opens the home page and sees a dismissible banner inviting them to install it. Tapping "Install" opens the browser's native install dialog. Once installed, the club app launches from the device's app drawer or home screen in its own window, without browser chrome.

**Why this priority**: This is the core value: turning the website into an app that visitors can launch directly. Without the installable app and the install action, nothing else matters.

**Independent Test**: On an Android phone with a supporting browser, open the home page, tap "Install" on the banner, confirm the native dialog, and launch the installed app from the app drawer.

**Acceptance Scenarios**:

1. **Given** a supporting browser that offers installation, the app is not installed and the banner was never dismissed, **When** the visitor opens the home page, **Then** the install banner is shown with an "Install" action and a dismiss control.
2. **Given** the banner is visible, **When** the visitor taps "Install", **Then** the browser's native install dialog opens.
3. **Given** the visitor accepts the native dialog, **When** installation completes, **Then** the banner disappears and the app opens from its home-screen icon showing the club name and icon.
4. **Given** the visitor cancels the native dialog, **When** it closes, **Then** the banner is hidden for the current visit and treated as dismissed (15-day cooldown applies).
5. **Given** the banner is visible, **When** the visitor scrolls, taps links or reads content behind it, **Then** the page remains fully usable (the banner never blocks content or controls).

---

### User Story 2 - Dismissed banner stays hidden for 15 days (Priority: P1)

A visitor who closes the banner does not see it again for at least 15 days, even after closing and reopening the browser. After the 15 days pass, the banner can appear again.

**Why this priority**: Avoiding nagging is part of the core experience and keeps the banner acceptable to visitors. It ships together with the banner.

**Independent Test**: Dismiss the banner, reload and restart the browser, and confirm it stays hidden; set the stored dismissal time to 16 days ago and confirm it reappears.

**Acceptance Scenarios**:

1. **Given** the banner is visible, **When** the visitor dismisses it, **Then** it disappears immediately and the dismissal time is remembered.
2. **Given** a dismissal less than 15 days old, **When** the visitor returns (including after a browser restart), **Then** the banner is not shown.
3. **Given** a dismissal 15 days old or older, **When** the visitor opens the home page and the install is available, **Then** the banner is shown again.
4. **Given** the stored dismissal value is missing, corrupted or in the future, **When** the home page loads, **Then** the banner is treated as never dismissed (missing or invalid) and the app does not fail.

---

### User Story 3 - Fallback hint on browsers without install prompt (Priority: P2)

A visitor on a browser that cannot trigger an install dialog (for example Safari on iOS or Firefox) sees a static hint on the home screen explaining how to add the site to the home screen from the browser menu ("Add to Home Screen"). The same dismiss and 15-day rules apply.

**Why this priority**: iOS is a stated target and cannot show a native prompt, so this makes installation possible there, but the Chromium flow delivers value on its own first.

**Independent Test**: Open the home page in Safari on iOS (or Firefox), see the hint with menu instructions, dismiss it, and confirm it stays hidden for 15 days.

**Acceptance Scenarios**:

1. **Given** a browser that does not offer a native install prompt, the app is not installed and no recent dismissal exists, **When** the visitor opens the home page, **Then** a hint banner explains how to use the browser menu's "Add to Home Screen" option, without an "Install" button.
2. **Given** the hint is visible, **When** the visitor dismisses it, **Then** it follows the same 15-day cooldown as the install banner.
3. **Given** a browser on a desktop device that cannot install web apps at all, **When** the visitor opens the home page, **Then** no banner and no hint is shown.

---

### User Story 4 - Installed users never see the banner (Priority: P1)

A visitor who already installed the app (or who is browsing inside the installed app) never sees the install banner or the hint.

**Why this priority**: Showing an install invitation inside the installed app would be a visible defect.

**Independent Test**: Open the installed app and confirm no banner appears, even with no dismissal recorded.

**Acceptance Scenarios**:

1. **Given** the app is running in its installed (standalone) window, **When** the home page loads, **Then** no banner and no hint is shown.
2. **Given** the visitor installs the app while the banner is visible, **When** the installation finishes, **Then** the banner disappears without a reload.

---

### User Story 5 - Basic use without connection after the first visit (Priority: P2)

After visiting once, a visitor who opens the app without a connection sees the app shell and the public pages they already visited (including public statistics and player data) instead of a browser error page; anything else shows a clear "no data without connection" message.

**Why this priority**: Installable apps are expected to open reliably; it is required for browsers to treat the site as installable and for the stated "works offline after first visit" requirement.

**Independent Test**: Visit the home page once online, switch the device to airplane mode, reopen the app and confirm the home page still opens.

**Acceptance Scenarios**:

1. **Given** the visitor loaded the home page at least once online, **When** they open the site or installed app without a connection, **Then** the app shell and the home page open without a browser error page.
2. **Given** the visitor viewed a public page with statistics or player data, **When** they open it offline, **Then** the page shows the data as last loaded, marked as possibly out of date.
3. **Given** the page needs sign-in, or its data was only available to a signed-in visitor, **When** the visitor opens it offline, **Then** nothing of it is shown and the message "En este momento no puedes ver datos porque estás sin conexión" appears instead.
4. **Given** the statistics were public when a page was cached and an admin later turns the setting off, **When** the visitor next goes online and the app learns the change, **Then** the cached statistics are discarded and not shown offline to a visitor who may no longer see them.
5. **Given** no connection and a page never visited before, **When** the visitor navigates to it, **Then** the message "En este momento no puedes ver datos porque estás sin conexión" is shown instead of a browser error.
6. **Given** a new version of the site is deployed, **When** the visitor goes online again, **Then** they get the updated content without having to clear data manually.

---

### Edge Cases

- Native install prompt arrives late (after first paint): the banner appears without shifting surrounding content.
- Visitor dismisses the native dialog: counts as a dismissal for the cooldown (see Story 1, scenario 4).
- A visitor signs out, or signs in as a different account, on a shared device: nothing account-specific was ever stored, so the next person sees only public pages.
- Cookies blocked: the banner still works for the current page view, and the dismissal applies only until reload (no failure).
- Visitor changes the device clock: a dismissal timestamp in the future is treated as invalid and the banner is shown (never hidden indefinitely).
- Visitor is on an admin or other non-home page: the banner is not shown (home screen only).
- Browser fires the install event more than once, or after the visitor already accepted: only one banner is shown and it does not reappear after installation.
- Private/incognito mode: the browser may not offer installation; the hint or nothing is shown, never an error.
- Visitor on a supporting browser with the install event not fired (criteria not met by the browser): falls back to the hint only on browsers known not to support the prompt; otherwise nothing is shown.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The site MUST be installable as an app on Android and iOS devices, with the club name, short name, icon set (including a maskable icon), theme and background colours, start page and standalone display mode, taken from the existing "Planilla en Triplicado" design tokens.
- **FR-002**: The site MUST register an offline-capable service worker so that the installability criteria of supporting browsers are met.
- **FR-003**: The home page MUST show a dismissible install banner only when all of these hold: (a) the browser offers a native install prompt, (b) the visitor has not dismissed the banner in the last 15 days, and (c) the app is not already installed.
- **FR-004**: Tapping "Install" on the banner MUST open the native install dialog.
- **FR-005**: Dismissing the banner, or cancelling the native dialog, MUST record the dismissal time and hide the banner immediately.
- **FR-006**: The dismissal time MUST be stored as a new typed preference in the existing visitor preferences cookie (`mfc-settings`, accessed only through `useSettingsCookies()` with a new `SettingsCookieKey` member, validator, tests and documentation row). No other storage (local storage, extra cookies) is used.
- **FR-007**: The banner MUST reappear once the stored dismissal is 15 days old or older. Missing, malformed or future-dated values MUST be treated as "never dismissed".
- **FR-008**: The dismissal MUST persist across browser restarts, and the banner MUST never be shown or flashed to a visitor who is in cooldown.
- **FR-009**: On browsers that cannot show a native prompt but can add sites to the home screen (e.g. Safari on iOS, Firefox on Android), the home page MUST show a static hint instructing the visitor to use the browser menu's "Add to Home Screen" option, with the same dismiss and 15-day rules and without an "Install" button.
- **FR-010**: No banner or hint MUST be shown when the app runs as an installed app, nor after a successful installation in the current session.
- **FR-011**: The banner and the hint MUST be built with the Nuxt UI alert component, follow the public design system (`DESIGN.md`, `--sheet-*` tokens) and not block interaction with the page content behind it (no modal, no overlay, no scroll lock).
- **FR-012**: All banner, hint, button and offline-page copy MUST be Spanish and come from the i18n messages (`es.json`).
- **FR-013**: The banner MUST appear without visible layout shift: either its space is reserved before it appears or it does not push existing content.
- **FR-014**: After one online visit, the app shell and previously visited pages (public pages only, including public statistics and player data) MUST open without a connection, showing the data as last loaded with an indication that it may be out of date. Unvisited pages MUST show the offline message "En este momento no puedes ver datos porque estás sin conexión".
- **FR-015**: Only public content is kept for offline use. Anything that needs sign-in (admin, profile, login, registration, signup and every request sent with a sign-in token) MUST never be stored nor served from storage; offline, such pages and data show the message "En este momento no puedes ver datos porque estás sin conexión". Stored statistics MUST stop being served offline once they are no longer public, and a new site version MUST replace the stored one without manual action.
- **FR-016**: The installable app MUST keep the existing indexing rules (default-closed, `seo-rules.ts`); the manifest and service worker MUST NOT make any page indexable.

### Key Entities

- **Install banner dismissal**: the moment the visitor last dismissed the banner or hint, stored in the visitor preferences cookie; absent means never dismissed; considered active for 15 days.
- **App manifest**: the identity of the installed app (name, short name, icons, colours, start page, display mode).
- **Install availability**: the per-visit state of whether the browser offers a native install, can only be guided by a hint, or cannot install, and whether the app is already installed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A visitor on a supporting Android browser can go from opening the home page to having the app installed in 3 taps or fewer (Install, confirm in the native dialog, and open).
- **SC-002**: The installed app opens on a device from the home screen in its own window, showing the club name and icon, in 100% of tested supported devices (Android Chromium, iOS Safari via "Add to Home Screen").
- **SC-003**: A dismissed banner is hidden on 100% of visits during the following 15 days, including after browser restarts, and reappears on the first eligible visit after day 15.
- **SC-004**: The banner never appears in the installed app or after a successful installation (0 occurrences in testing).
- **SC-005**: Showing the banner adds no measurable layout shift (cumulative layout shift contribution of 0 on the home page).
- **SC-006**: After one online visit, 100% of previously visited pages (public ones) open without a connection, and unvisited pages show a friendly offline message instead of a browser error.
- **SC-007**: The site passes the browser installability audit with no installability errors.
- **SC-008**: With the banner visible, all links, buttons and scrolling in the page behind it remain usable (0 blocked interactions in manual and automated checks).
- **SC-009**: After signing out, 0 items of signed-in content are available offline (none was ever stored), and credentials, tokens, admin and account data are never stored.

## Assumptions

- The dismissal is stored in the existing `mfc-settings` cookie (one-year lifetime, persists across restarts) instead of local storage, to comply with the project rule that all visitor preferences use that single typed cookie. The value is a dismissal timestamp; the 15-day cooldown is calculated by comparing it with the current time.
- "Home screen" means the public home page (`/`). Other pages never show the banner.
- "Returning visitor" in the request is interpreted as any visitor eligible under FR-003; no separate visit counting is done.
- iOS cannot show a native prompt, so iOS Safari users get the hint (FR-009) rather than the install button.
- Existing brand assets (`ministrosfc_logo.jpeg`) are the source for the icon set; final icon sizes (including maskable) are produced as part of this feature.
- Offline support covers the app shell and pages the visitor already visited and was allowed to see (clarified: public pages only, nothing private stored); no background sync, push notifications or offline writes are included.
- The site is served over HTTPS in all deployed environments (a requirement for installation); local development uses the existing HTTPS dev host.
- Out of scope: push notifications, app-store listings (Play Store/App Store), offline admin features, and any change to the feature flags or statistics access rules.
