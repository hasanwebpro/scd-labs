# Architecture and folder structure

The assignment suggests `frontend`, `backend` and `database` folders. The project already keeps these apart under other names, so nothing was renamed.

| Assignment name | Folder in this project | Contents |
|---|---|---|
| frontend | apps/web | React screens, components, API client |
| backend | apps/server | Express routes, services, repositories, payment and shipping adapters |
| database | database/ and apps/server/src/db | MySQL server script, tables, migrations, demo data |
| shared | packages/shared | Validation rules and data types used by frontend and backend |
| documentation | documentation/ | Research, design templates, prompts, screenshots |

## Layers

```
Browser (apps/web)
   |  HTTP + JSON, session cookie
Controllers and middleware      read the request, check sign-in and role
Services                        business rules and transactions
Repositories                    all SQL
MySQL 8
```

| Rule | Why |
|---|---|
| Screens reach data only through apps/web/src/api | One place to change when the API changes |
| Controllers call services, never the database | Business rules stay testable |
| Services depend on repository interfaces | SOLID (dependency inversion) |
| Only repositories build SQL | The database can change without touching business rules |
| container.ts is the only place that creates concrete classes | One wiring point |

## What this stage changed

`PersonalizedFeedStrategy` built part of an SQL query inside a service. The SQL moved into the product repository; the service now passes category weights. A test written before the change checks that the feed still puts the shopper's favourite category first.

Moving from SQLite to MySQL only needed changes in the data layer, the wiring and `await` calls, which shows the layers hold.
