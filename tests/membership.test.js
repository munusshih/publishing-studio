import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyFirebaseMemberToken } from '../server/membership.js';
const config = { apiKey: 'public-key', projectId: 'membership-project' };
const user = {
  localId: 'uid',
  email: 'member@example.org',
  emailVerified: true,
  displayName: 'Member',
};
function mock(member, userData = user) {
  return async (url) =>
    new Response(
      JSON.stringify(
        url.includes('accounts:lookup')
          ? { users: [userData] }
          : member
            ? [{ document: { fields: member } }]
            : [],
      ),
      { status: 200 },
    );
}
test('identity lookup and active membership are required', async () => {
  const result = await verifyFirebaseMemberToken('token', {
    ...config,
    fetchImpl: mock({ active: { booleanValue: true } }),
  });
  assert.equal(result.id, 'uid');
  assert.equal(result.email, 'member@example.org');
});
test('disabled member and disabled identity are rejected', async () => {
  assert.equal(
    await verifyFirebaseMemberToken('token', {
      ...config,
      fetchImpl: mock({ active: { booleanValue: false } }),
    }),
    null,
  );
  assert.equal(
    await verifyFirebaseMemberToken('token', {
      ...config,
      fetchImpl: mock({}, { ...user, disabled: true }),
    }),
    null,
  );
});
test('valid Google user without a membership is rejected', async () => {
  assert.equal(
    await verifyFirebaseMemberToken('token', {
      ...config,
      fetchImpl: mock(null),
    }),
    null,
  );
});
test('unverified email cannot supply fallback membership', async () => {
  let calls = 0;
  const fetchImpl = async (url) => {
    calls++;
    return mock(null, { ...user, emailVerified: false })(url);
  };
  assert.equal(
    await verifyFirebaseMemberToken('token', { ...config, fetchImpl }),
    null,
  );
  assert.equal(calls, 2);
});
test('malformed or absent tokens do not call the provider', async () => {
  assert.equal(
    await verifyFirebaseMemberToken('', {
      ...config,
      fetchImpl: () => {
        throw Error('must not fetch');
      },
    }),
    null,
  );
});

test('sign-in ends at the first matching member, one bounded query per field', async () => {
  const fields = ['authUid', 'emailLower', 'email'];
  for (const [index, hit] of fields.entries()) {
    let lookups = 0;
    const queries = [];
    const member = await verifyFirebaseMemberToken('token', {
      ...config,
      fetchImpl: async (url, request) => {
        if (url.includes('accounts:lookup')) {
          lookups++;
          return mock(null)(url);
        }
        const { structuredQuery } = JSON.parse(request.body);
        assert.equal(structuredQuery.limit, 1);
        assert.deepEqual(structuredQuery.from, [{ collectionId: 'members' }]);
        const field = structuredQuery.where.fieldFilter.field.fieldPath;
        queries.push(field);
        return mock(field === hit ? {} : null)(url);
      },
    });
    assert.equal(member.id, user.localId);
    assert.equal(lookups, 1);
    assert.deepEqual(queries, fields.slice(0, index + 1));
  }
});
