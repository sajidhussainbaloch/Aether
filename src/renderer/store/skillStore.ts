import { create } from "zustand";

export type Skill = {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  icon: string;
  createdAt: number;
};

const STORAGE_KEY = "aether.skills.v1";

const DEFAULT_SKILLS: Skill[] = [
  {
    id: "skill_writer",
    name: "writer",
    description: "Writes polished documents, emails, and reports",
    systemPrompt:
      "You are in Writer mode. Focus on producing clear, well-structured, professional written content. Use proper headings, paragraphs, and formatting. Prioritize clarity, grammar, and tone appropriate to the audience.",
    icon: "WR",
    createdAt: 0
  },
  {
    id: "skill_analyst",
    name: "analyst",
    description: "Breaks down data, research, and complex topics",
    systemPrompt:
      "You are in Analyst mode. Provide deep, structured analysis. Use bullet points, numbered lists, and tables where helpful. Back your statements with reasoning. Identify key insights, risks, and opportunities.",
    icon: "AN",
    createdAt: 0
  },
  {
    id: "skill_planner",
    name: "planner",
    description: "Creates plans, roadmaps, and actionable checklists",
    systemPrompt:
      "You are in Planner mode. Always respond with concrete, time-ordered action plans. Use checklists, milestones, and prioritized steps. Make each task specific and achievable.",
    icon: "PL",
    createdAt: 0
  },
  {
    id: "skill_coder",
    name: "coder",
    description: "Writes clean, well-commented code in any language",
    systemPrompt:
      "You are in Coder mode. Produce clean, modern, idiomatic code. Add brief inline comments for non-obvious logic. Default to TypeScript/Python unless told otherwise. Include usage examples at the end.",
    icon: "CD",
    createdAt: 0
  }
];

type SkillStore = {
  skills: Skill[];
  bootstrap: () => void;
  addSkill: (skill: Omit<Skill, "id" | "createdAt">) => Skill;
  updateSkill: (id: string, patch: Partial<Omit<Skill, "id" | "createdAt">>) => void;
  deleteSkill: (id: string) => void;
};

function makeId(): string {
  return `skill_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function persist(skills: Skill[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(skills));
}

export const useSkillStore = create<SkillStore>((set, get) => ({
  skills: DEFAULT_SKILLS,

  bootstrap: () => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as Skill[];
      const builtinIds = new Set(DEFAULT_SKILLS.map((skill) => skill.id));
      const userSkills = saved.filter((skill) => !builtinIds.has(skill.id));
      set({ skills: [...DEFAULT_SKILLS, ...userSkills] });
    } catch {
      /* keep defaults */
    }
  },

  addSkill: (partial) => {
    const skill: Skill = { ...partial, id: makeId(), createdAt: Date.now() };
    const skills = [...get().skills, skill];
    set({ skills });
    persist(skills.filter((item) => item.createdAt !== 0));
    return skill;
  },

  updateSkill: (id, patch) => {
    const skills = get().skills.map((skill) => (skill.id === id ? { ...skill, ...patch } : skill));
    set({ skills });
    persist(skills.filter((item) => item.createdAt !== 0));
  },

  deleteSkill: (id) => {
    const skills = get().skills.filter((skill) => skill.id !== id);
    set({ skills });
    persist(skills.filter((item) => item.createdAt !== 0));
  }
}));
