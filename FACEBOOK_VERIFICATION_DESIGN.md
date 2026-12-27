# Facebook-linked player verification research notes

## Confirmed implementation boundary

Meta documents Facebook Login as an OAuth login and permissions flow. Its Graph API User reference describes the returned app-scoped user ID as unique to the app. DropZone BD can use that app-scoped ID as a unique **linked-identity key**; it must not claim that Facebook Login proves a person’s real-world identity, age, esports eligibility, or ownership of a PUBG Mobile account.

## Product rule proposed for DropZone BD

The platform should enforce **one app-scoped Facebook account ID → one claimed Player Legacy record** with a unique database constraint. A player may not detach or transfer that record through a self-service action. Exceptional recovery, duplicate-account disputes, or fraud concerns should remain an administrator-reviewed process with a preserved audit log.

## Screenshot ranking boundary

Player screenshots may support automatic extraction and provisional scoring, but they should not create an official ranking by themselves. The platform should store the raw evidence, extraction confidence, claimed PUBG Mobile UID, source match, and duplicate-image fingerprint; only accepted evidence associated with a verified player record should enter ranking calculations.

## Sources

- [Meta Facebook Login documentation](https://developers.facebook.com/documentation/facebook-login)
- [Meta Graph API User reference](https://developers.facebook.com/docs/graph-api/reference/user/)
