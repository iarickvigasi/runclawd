import { describe, expect, expectTypeOf, it } from 'vitest';
import type { AuthSession, AuthUser } from '../types.js';

describe('AuthUser type', () => {
  it('has the correct shape with all required fields', () => {
    const user: AuthUser = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      clerkId: 'user_2abc123def',
      email: 'test@example.com',
      name: 'Test User',
    };

    expect(user.id).toBe('550e8400-e29b-41d4-a716-446655440000');
    expect(user.clerkId).toBe('user_2abc123def');
    expect(user.email).toBe('test@example.com');
    expect(user.name).toBe('Test User');
  });

  it('allows null name', () => {
    const user: AuthUser = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      clerkId: 'user_2abc123def',
      email: 'test@example.com',
      name: null,
    };

    expect(user.name).toBeNull();
  });

  it('has the correct field types', () => {
    expectTypeOf<AuthUser>().toHaveProperty('id');
    expectTypeOf<AuthUser>().toHaveProperty('clerkId');
    expectTypeOf<AuthUser>().toHaveProperty('email');
    expectTypeOf<AuthUser>().toHaveProperty('name');

    expectTypeOf<AuthUser['id']>().toBeString();
    expectTypeOf<AuthUser['clerkId']>().toBeString();
    expectTypeOf<AuthUser['email']>().toBeString();
    expectTypeOf<AuthUser['name']>().toEqualTypeOf<string | null>();
  });
});

describe('AuthSession type', () => {
  it('has the correct shape with all required fields', () => {
    const session: AuthSession = {
      userId: 'user_2abc123def',
      sessionId: 'sess_abc123',
    };

    expect(session.userId).toBe('user_2abc123def');
    expect(session.sessionId).toBe('sess_abc123');
  });

  it('has the correct field types', () => {
    expectTypeOf<AuthSession>().toHaveProperty('userId');
    expectTypeOf<AuthSession>().toHaveProperty('sessionId');

    expectTypeOf<AuthSession['userId']>().toBeString();
    expectTypeOf<AuthSession['sessionId']>().toBeString();
  });
});

describe('type compatibility', () => {
  it('AuthUser can be used in collection patterns', () => {
    const users: AuthUser[] = [
      {
        id: '1',
        clerkId: 'clerk_1',
        email: 'a@example.com',
        name: 'Alice',
      },
      {
        id: '2',
        clerkId: 'clerk_2',
        email: 'b@example.com',
        name: null,
      },
    ];

    expect(users).toHaveLength(2);
    expect(users[0].name).toBe('Alice');
    expect(users[1].name).toBeNull();
  });

  it('AuthUser can be used with Record lookup patterns', () => {
    const userById: Record<string, AuthUser> = {};
    const user: AuthUser = {
      id: '1',
      clerkId: 'clerk_1',
      email: 'a@example.com',
      name: 'Alice',
    };

    userById[user.id] = user;
    expect(userById['1']).toEqual(user);
  });

  it('AuthSession can be used to look up users', () => {
    const session: AuthSession = {
      userId: 'user_abc',
      sessionId: 'sess_123',
    };

    // Session userId should be usable as a lookup key
    const mockUserLookup = (clerkId: string): AuthUser | null => {
      if (clerkId === 'user_abc') {
        return {
          id: '1',
          clerkId: 'user_abc',
          email: 'test@example.com',
          name: 'Test',
        };
      }
      return null;
    };

    const user = mockUserLookup(session.userId);
    expect(user).not.toBeNull();
    expect(user?.clerkId).toBe(session.userId);
  });
});
