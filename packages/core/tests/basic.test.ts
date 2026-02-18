import { SkillRegistry, SecurityManager, Orchestrator, Skill, Provider, ProviderType } from "../src/index";

class EchoSkill implements Skill {
  id = "echo";
  name = "Echo";
  version = "0.0.1";
  provider: Provider = { id: "local", type: "local" as ProviderType };
  capabilities = ["echo"];
  tags = ["test"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];
  async invoke(params: Record<string, unknown>) {
    return { ok: true, data: params };
  }
}

describe('Basic Orchestration Flow', () => {
  it('should create registry and invoke skill successfully', async () => {
    const registry = new SkillRegistry();
    const security = new SecurityManager();
    const orchestrator = new Orchestrator(registry, security);
    registry.add(new EchoSkill());

    const res = await orchestrator.invoke("echo", { a: 1 });

    expect(res.ok).toBe(true);
    expect(res.data).toEqual({ a: 1 });
  });

  it('should handle non-existent skills', async () => {
    const registry = new SkillRegistry();
    const security = new SecurityManager();
    const orchestrator = new Orchestrator(registry, security);

    const res = await orchestrator.invoke("non-existent", {});

    expect(res.ok).toBe(false);
    expect(res.error).toBe("skill_not_found");
  });
});
