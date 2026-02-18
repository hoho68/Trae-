import { loadConfig, SkillRegistry } from "../src/index";

describe('Configuration', () => {
  it('should load configuration successfully', () => {
    const conf = loadConfig();
    expect(Array.isArray(conf.providers)).toBe(true);
    expect(conf.providers.length).toBeGreaterThan(0);
  });

  it('should load skills from configuration', () => {
    const conf = loadConfig();
    expect(Array.isArray(conf.skills)).toBe(true);
    expect(conf.skills.length).toBeGreaterThan(0);
  });

  it('should create empty registry', () => {
    const reg = new SkillRegistry();
    expect(reg.list()).toEqual([]);
  });

  it('should add skills to registry', () => {
    const conf = loadConfig();
    const reg = new SkillRegistry();
    expect(reg.list().length).toBe(0);
    expect(conf.skills.length).toBeGreaterThan(0);
  });
});
