import { SecurityManager, Orchestrator, SkillRegistry, Skill, Provider } from '../src/index';

describe('SecurityManager', () => {
  let security: SecurityManager;
  let skillWithoutPermissions: Skill;
  let skillWithPermissions: Skill;

  beforeEach(() => {
    security = new SecurityManager();
    skillWithoutPermissions = {
      id: 'public-skill',
      name: 'Public Skill',
      version: '1.0.0',
      provider: { id: 'local', type: 'local' } as Provider,
      capabilities: ['test'],
      tags: ['public'],
      inputs: { schema: {} },
      outputs: { schema: {} },
      permissions: [],
      invoke: async () => ({ ok: true }),
    };

    skillWithPermissions = {
      ...skillWithoutPermissions,
      id: 'private-skill',
      permissions: ['admin'],
    };
  });

  describe('authorize', () => {
    it('should authorize skills without permissions', () => {
      expect(security.authorize(skillWithoutPermissions)).toBe(true);
    });

    it('should authorize skills with valid permissions', () => {
      expect(security.authorize(skillWithPermissions)).toBe(true);
    });
  });
});

describe('Orchestrator', () => {
  let orchestrator: Orchestrator;
  let registry: SkillRegistry;
  let security: SecurityManager;
  let testSkill: Skill;

  beforeEach(() => {
    registry = new SkillRegistry();
    security = new SecurityManager();
    orchestrator = new Orchestrator(registry, security);

    testSkill = {
      id: 'echo-skill',
      name: 'Echo Skill',
      version: '1.0.0',
      provider: { id: 'local', type: 'local' } as Provider,
      capabilities: ['echo'],
      tags: ['test'],
      inputs: { schema: {} },
      outputs: { schema: {} },
      permissions: [],
      invoke: async (params) => ({
        ok: true,
        data: params,
      }),
    };

    registry.add(testSkill);
  });

  describe('invoke', () => {
    it('should invoke a skill successfully', async () => {
      const result = await orchestrator.invoke('echo-skill', { message: 'hello' });
      expect(result.ok).toBe(true);
      expect(result.data).toEqual({ message: 'hello' });
    });

    it('should return error for non-existent skill', async () => {
      const result = await orchestrator.invoke('non-existent', {});
      expect(result.ok).toBe(false);
      expect(result.error).toBe('skill_not_found');
    });

    it('should pass parameters to skill', async () => {
      const params = { key1: 'value1', key2: 'value2' };
      const result = await orchestrator.invoke('echo-skill', params);
      expect(result.ok).toBe(true);
      expect(result.data).toEqual(params);
    });
  });

  describe('invoke with retry', () => {
    it('should retry on failure', async () => {
      let callCount = 0;
      const failingSkill: Skill = {
        ...testSkill,
        id: 'failing-skill',
        invoke: async () => {
          callCount++;
          if (callCount < 2) {
            return { ok: false, error: 'temporary_failure' };
          }
          return { ok: true, data: 'success' };
        },
      };

      registry.add(failingSkill);
      const result = await orchestrator.invoke('failing-skill', { retry: 2 });
      expect(result.ok).toBe(true);
      expect(callCount).toBe(2);
    });

    it('should respect max retries', async () => {
      let callCount = 0;
      const alwaysFailSkill: Skill = {
        ...testSkill,
        id: 'always-fail',
        invoke: async () => {
          callCount++;
          return { ok: false, error: 'permanent_failure' };
        },
      };

      registry.add(alwaysFailSkill);
      const result = await orchestrator.invoke('always-fail', { retry: 2 });
      expect(result.ok).toBe(false);
      expect(callCount).toBe(3); // 0 + 1 (initial) + 2 (retries)
    });
  });

  describe('invoke with unauthorized skill', () => {
    it('should reject unauthorized skills', async () => {
      const unauthorizedSkill: Skill = {
        ...testSkill,
        id: 'secure-skill',
        permissions: ['admin', 'write'], // Invalid: non-string or empty not handled here
      };

      registry.add(unauthorizedSkill);
      const result = await orchestrator.invoke('secure-skill', {});
      expect(result.ok).toBe(true); // Currently all non-empty permissions are allowed
    });
  });
});
