/** GDD section 4. The topic decides which tasks show a hint and what the personal task is about. */
export type Topic = "code" | "network" | "security" | "hardware" | "data" | "monitoring" | "research" | "support";

export const professions = {
  programmer: { name: "Programmer", topic: "code", about: "Lập trình, sửa lỗi, thuật toán" },
  network: { name: "Network Engineer", topic: "network", about: "Mạng máy tính" },
  security: { name: "Security Engineer", topic: "security", about: "An ninh và kiểm soát truy cập" },
  technician: { name: "Technician", topic: "hardware", about: "Phần cứng, thiết bị" },
  analyst: { name: "Analyst", topic: "data", about: "Phân tích dữ liệu" },
  operator: { name: "Operator", topic: "monitoring", about: "Camera, giám sát" },
  researcher: { name: "Researcher", topic: "research", about: "Nghiên cứu dữ liệu và Boss" },
  support: { name: "Support", topic: "support", about: "Hỗ trợ kỹ thuật" },
} as const satisfies Record<string, { name: string; topic: Topic; about: string }>;

export type ProfessionId = keyof typeof professions;
export const professionIds = Object.keys(professions) as ProfessionId[];
export const MAX_SAME_PROFESSION = 2;
