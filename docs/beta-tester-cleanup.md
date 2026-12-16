# Beta tester cleanup

Accounts created through `/beta/start` or `/onboarding/save` are stored with
`profiles.beta_tester = true`. Everyone else stays `false`. Do not run the
cleanup until launch. The SELECT is read-only.

## List testers

```sql
select id, username, account_role, account_status, beta_tester, created_at
from public.profiles
where beta_tester = true
order by created_at;
```

## Cleanup at launch

Review the list first. This turns the flag off. It does not delete accounts.

```sql
update public.profiles
set beta_tester = false
where beta_tester = true;
```
