import { describe, expect, it } from 'vitest';
import { canUserManageProject, isShareRecordActive } from '@/lib/projectSerializer';
import { contactFormSchema, roomConfigSchema } from '@/lib/validation';

describe('Authorization & Share Token Access Logic', () => {
  it('restricts project management strictly to the owner', () => {
    expect(canUserManageProject('user_a', 'user_a')).toBe(true);
    expect(canUserManageProject('user_a', 'user_b')).toBe(false);
    expect(canUserManageProject('user_a', null)).toBe(false);
  });

  it('evaluates share link expiration and revocation states accurately', () => {
    const now = new Date('2026-06-01T12:00:00Z');
    expect(isShareRecordActive({ revokedAt: null, expiresAt: null }, now)).toBe(true);
    expect(
      isShareRecordActive({ revokedAt: null, expiresAt: new Date('2026-06-10T12:00:00Z') }, now)
    ).toBe(true);
    expect(
      isShareRecordActive({ revokedAt: null, expiresAt: new Date('2026-05-30T12:00:00Z') }, now)
    ).toBe(false);
    expect(
      isShareRecordActive({ revokedAt: new Date('2026-05-31T12:00:00Z'), expiresAt: null }, now)
    ).toBe(false);
  });
});

describe('Room & Contact Schema Edge-Case Validation', () => {
  it('rejects negative, zero, and impossible room measurements', () => {
    expect(
      roomConfigSchema.safeParse({
        widthCm: 0,
        depthCm: 400,
        ceilingHeightCm: 280,
      }).success
    ).toBe(false);

    expect(
      roomConfigSchema.safeParse({
        widthCm: -300,
        depthCm: 400,
        ceilingHeightCm: 280,
      }).success
    ).toBe(false);

    // Door extending past wall width
    const invalidDoor = roomConfigSchema.safeParse({
      shape: 'RECTANGLE',
      widthCm: 300,
      depthCm: 300,
      ceilingHeightCm: 260,
      openings: [
        {
          kind: 'DOOR',
          wall: 'NORTH',
          offsetCm: 250,
          widthCm: 90,
          heightCm: 210,
          sillHeightCm: 0,
          swingDirection: 'INWARD_LEFT',
          label: 'Impossible Door',
        },
      ],
    });
    expect(invalidDoor.success).toBe(false);
  });

  it('rejects bot contact submissions filling the honeypot field', () => {
    const bot = contactFormSchema.safeParse({
      name: 'Spam Bot',
      email: 'bot@spam.example',
      topic: 'general',
      message: 'Buy cheap furniture links here right now!',
      website: 'https://spam.example',
    });
    expect(bot.success).toBe(false);
  });
});
