import { SkillRegistry, Skill, Provider } from '../src/index';

describe('SkillRegistry', () => {
  let registry: SkillRegistry;
  let mockSkill: Skill;

  beforeEach(() => {
    registry = new SkillRegistry();
    mockSkill = {
      id: 'test-skill',
      name: 'Test Skill',
      version: '1.0.0',
      provider: { id: 'local', type: 'local' } as Provider,
      capabilities: ['test', 'demo'],
      tags: ['testing', 'example'],
      inputs: { schema: {} },
      outputs: { schema: {} },
      permissions: [],
      invoke: async () => ({ ok: true, data: 'test' }),
    };
  });

  describe('add', () => {
    it('should add a skill to the registry', () => {
      registry.add(mockSkill);
      const skill = registry.get('test-skill');
      expect(skill).toBeDefined();
      expect(skill?.name).toBe('Test Skill');
    });

    it('should add multiple skills', () => {
      const skill2: Skill = { ...mockSkill, id: 'skill-2', name: 'Skill 2' };
      registry.add(mockSkill);
      registry.add(skill2);
      expect(registry.list().length).toBe(2);
    });
  });

  describe('get', () => {
    it('should return a skill by id', () => {
      registry.add(mockSkill);
      const skill = registry.get('test-skill');
      expect(skill).toEqual(mockSkill);
    });

    it('should return undefined for non-existent skill', () => {
      const skill = registry.get('non-existent');
      expect(skill).toBeUndefined();
    });
  });

  describe('remove', () => {
    it('should remove a skill from the registry', () => {
      registry.add(mockSkill);
      registry.remove('test-skill');
      expect(registry.get('test-skill')).toBeUndefined();
    });
  });

  describe('list', () => {
    it('should return all skills', () => {
      const skill2: Skill = { ...mockSkill, id: 'skill-2' };
      const skill3: Skill = { ...mockSkill, id: 'skill-3' };
      registry.add(mockSkill);
      registry.add(skill2);
      registry.add(skill3);
      expect(registry.list().length).toBe(3);
    });

    it('should return empty array when no skills', () => {
      expect(registry.list()).toEqual([]);
    });
  });

  describe('search', () => {
    beforeEach(() => {
      registry.add(mockSkill);
      registry.add({
        ...mockSkill,
        id: 'search-skill',
        name: 'Search Skill',
        capabilities: ['search'],
        tags: ['data'],
      });
    });

    it('should search by text', () => {
      const results = registry.search({ text: 'Search' });
      expect(results.length).toBe(1);
      expect(results[0].id).toBe('search-skill');
    });

    it('should search by tags', () => {
      const results = registry.search({ tags: ['testing'] });
      expect(results.length).toBe(1);
      expect(results[0].id).toBe('test-skill');
    });

    it('should search by capabilities', () => {
      const results = registry.search({ capabilities: ['search'] });
      expect(results.length).toBe(1);
      expect(results[0].id).toBe('search-skill');
    });

    it('should return empty for no matches', () => {
      const results = registry.search({ text: 'nonexistent' });
      expect(results).toEqual([]);
    });
  });
});
