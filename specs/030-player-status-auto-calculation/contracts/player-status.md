# Contract: Player status endpoints

Base path `/api/v1`. Responses follow the existing `{ data }` / `{ code, message, statusCode }` shapes. User-facing messages are Spanish.

## PATCH `/players/:id/status`

**Access**: Editor or Admin; DT only for `GUEST` players (unchanged guard).

**Body** (one of):

```json
{ "statusMode": "MANUAL", "status": "ACTIVE" }
{ "statusMode": "MANUAL", "status": "INACTIVE" }
{ "statusMode": "AUTO" }
```

Legacy body `{ "status": "ACTIVE" | "INACTIVE" }` is accepted and means `MANUAL`.

| Rule | Result |
| --- | --- |
| `MANUAL` without `status` | 400 validation error |
| `AUTO` with `status` | 400 validation error |
| `AUTO` for a `GUEST` | 422 `PLAYER_STATUS_AUTO_NOT_ALLOWED`: "Los jugadores invitados no admiten estado automático." |
| DT on a non-guest | 403 (unchanged) |
| Unknown player | 404 `PLAYER_NOT_FOUND` |

**200**: `{ "data": Player }` including `statusMode` and the resulting `status`. For `AUTO` the status is recalculated before responding; a recalculation failure returns 500 and leaves the mode unchanged (the change is applied in one transaction).

## POST `/players` and PATCH `/players/:id` (admin form, multipart)

New optional field `statusMode` (`AUTO | MANUAL`) next to the existing `status`. Registered players default to `AUTO` when omitted; guests are forced to `MANUAL` at every creation site (admin create, guest signup, profile paths). `status` is required only when `statusMode = MANUAL`.

## Read endpoints

- `GET /players`, `GET /players/:id` include `statusMode` only for Editor+ callers.
- Public/anonymous responses and every `PlayerPublic` payload MUST NOT contain `statusMode`.
- Filtering by `status` keeps filtering on the resulting status.

## Triggered recalculation (no endpoint)

| Trigger | Where |
| --- | --- |
| Game saved with a transition into `COMPLETED` | `GameService.updateGame` |
| Scheduled IN_PROGRESS → COMPLETED | `GameStatusTransitionJob` (once per batch) |
| Participant changed on a `COMPLETED` game | `GameService.addParticipantToGame`, `removeParticipantFromGame`; `ParticipationService.adminModifyParticipant`, `signupParticipant`, `removeParticipant` (not `updateParticipantStats`) |
| Setting `players.minActiveGames` saved | `SettingsService` |
| Player switched to `AUTO` | status endpoint above |
| CSV import finished successfully | CSV import handler (once) |

Log line per run (Pino): `{ reason, windowGameIds, minActiveGames, toActive, toInactive }` at `info`; failures at `error` with the reason.
