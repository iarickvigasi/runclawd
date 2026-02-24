import { describe, expect, it } from 'vitest';
import {
  type BootstrapTemplateParams,
  generateBootstrapMd,
} from '../services/bootstrap-template.js';
import { generateUserMd } from '../services/user-template.js';

describe('generateBootstrapMd', () => {
  const params: BootstrapTemplateParams = { shikigamiName: 'Kitsune' };

  it('interpolates the Shikigami name', () => {
    const result = generateBootstrapMd(params);
    expect(result).toContain('Kitsune');
    // Name should appear at least twice (greeting + intro instruction)
    const matches = result.match(/Kitsune/g);
    expect(matches?.length).toBeGreaterThanOrEqual(2);
  });

  it('includes BOOTSTRAP.md deletion instruction', () => {
    const result = generateBootstrapMd(params);
    expect(result).toContain('BOOTSTRAP.md');
    expect(result.toLowerCase()).toContain('delete');
  });

  it('includes USER.md write instruction', () => {
    const result = generateBootstrapMd(params);
    expect(result).toContain('USER.md');
    expect(result.toLowerCase()).toContain('write');
  });

  it('includes required discovery topics', () => {
    const result = generateBootstrapMd(params);
    expect(result).toContain('Must Ask');
    expect(result.toLowerCase()).toContain('name');
    expect(result.toLowerCase()).toContain('profession');
  });

  it('includes resumability instruction', () => {
    const result = generateBootstrapMd(params);
    // Should instruct agent to check USER.md for existing data
    expect(result).toContain('USER.md');
    expect(result.toLowerCase()).toContain('pick up');
  });

  it('stays under 4000 characters (~800 token budget)', () => {
    const result = generateBootstrapMd(params);
    expect(result.length).toBeLessThan(4000);
  });

  it('includes wrapping up section with recap and first task', () => {
    const result = generateBootstrapMd(params);
    expect(result.toLowerCase()).toContain('wrapping up');
    expect(result.toLowerCase()).toContain('recap');
    expect(result.toLowerCase()).toContain('first task');
  });

  it('includes conversation style rules', () => {
    const result = generateBootstrapMd(params);
    expect(result.toLowerCase()).toContain('one question');
    expect(result.toLowerCase()).toContain('enthusiastic');
  });

  it('works with different names', () => {
    const result = generateBootstrapMd({ shikigamiName: 'Tanuki' });
    expect(result).toContain('Tanuki');
    expect(result).not.toContain('Kitsune');
  });
});

describe('generateUserMd', () => {
  it('returns a scaffold with Name and Profession fields', () => {
    const result = generateUserMd();
    expect(result).toContain('Name:');
    expect(result).toContain('Profession:');
  });

  it('includes structured sections', () => {
    const result = generateUserMd();
    expect(result).toContain('## Basics');
    expect(result).toContain('## Tools & Workflows');
    expect(result).toContain('## Preferences');
    expect(result).toContain('## Notes');
  });

  it('includes explanatory comments', () => {
    const result = generateUserMd();
    expect(result).toContain('<!--');
    expect(result).toContain('first conversation');
  });
});
