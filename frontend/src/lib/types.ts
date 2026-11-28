export interface Doc {
  id: string;
  filename: string;
  pageCount: number;
  wordCount: number;
  text: string;
  addedAt: string; // ISO date
  sizeBytes?: number;
  sample?: boolean;
}

export interface User {
  id: number;
  email: string;
  name: string;
  created_at: string;
}

export type MotionPref = "system" | "reduce" | "full";

export interface Settings {
  motion: MotionPref;
  graphLabels: "all" | "documents" | "hover";
}
