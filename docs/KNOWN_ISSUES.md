# Confirmed issues

## An old write can replace freshly loaded state after same-account reauthentication

Scope: the in-memory workspace in `src/lib/store.tsx`. This was reproduced with
mocked persistence and a deferred write response. The reproduction did not delete
database records; it replaced the newer record list displayed by the client.

Reproduction sequence:

1. Sign in as one account and load an application.
2. Start editing it while holding the save response pending.
3. Sign out, then sign in again as the same account.
4. Finish loading a newer workspace containing the application and an additional record.
5. Resolve the old save response.
6. Observe that the prior operation commits its older workspace snapshot, hiding
   the additional record and replacing newer values in memory.

The current queue and commit guards compare the owner ID. That protects a switch
to a different account, but the same owner ID also matches after signing out and
back in. A future behavior fix needs to distinguish authentication/workspace
generations, including work already queued before the session change.

No fix is included in this maintenance run because production behavior changes
were explicitly excluded. Keep the existing different-account isolation tests;
they cover a separate case that already passes.
