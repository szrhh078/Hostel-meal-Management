# HMS Pro live database repair record

These additive migrations were applied successfully to Supabase project `jgoshzbxszpslwqbxine` on 29 December 2026. The existing hostel database was not reset.

| Migration | Purpose | Result |
|---|---|---|
| `hms_join_code_generation_repair` | Creates secure join-code table, four-digit generation RPC and history RPC | Applied and verified |
| `hms_join_hostel_by_code_repair` | Adds authenticated join-by-code RPC and links/creates a resident profile | Applied and verified |
| `hms_operations_schema_repair` | Adds guest meals, meal-off requests, messages, notifications, cash/living ledgers, audit logs and backup history | Applied |
| `hms_smart_tools_schema_repair` | Adds due reminders, bazar price history, resident wallet, QR tokens/scans, marketplace, maintenance and emergency fund tables | Applied |
| `hms_member_realtime_publication` | Publishes member/resident changes to Supabase Realtime | Applied and verified |
| `enable_pg_cron_for_hms_reminders` | Enables PostgreSQL Cron | Applied |
| `hms_daily_due_reminder_notifications` | Schedules due-reminder in-app notifications at 09:00 Asia/Dhaka | Applied; active job verified |
| `hms_emergency_fund_resident_relation` | Adds the resident relationship needed by the emergency-fund UI query | Applied |

The Edge Functions `generate-qr` (v1), `ai-assistant` (v1), and `translate` (v2) are deployed and marked active with JWT verification enabled.

## Important

Do not manually re-run the historical SQL files in this repository against the live project. The actual project migration history has versioned entries for the repairs. Inspect the Supabase migration history before changing production schema again.

## External provider configuration

- The QR renderer requires no third-party secret.
- The translator uses a free MyMemory fallback when `GOOGLE_TRANSLATE_API_KEY` is absent. A Google key is optional and should be stored only as a Supabase Edge Function secret.
- Open-ended AI analysis requires `OPENAI_API_KEY` as a Supabase Edge Function secret. Without it, the UI has deterministic local answers for supported meal/bazar questions.
- Daily due reminders use PostgreSQL Cron and insert in-app notifications. No browser push, email or SMS delivery is configured.
- Google Drive backup source remains undeployed and unscheduled.
