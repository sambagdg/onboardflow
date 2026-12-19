export interface Task {
  id: string;
  project_id: string;
  title: string;
  description?: string;
  due_date?: string | null; // "AAAA-MM-JJ"
  completed: boolean;
  kind: "action" | "document";
  approved_at?: string | null; // instant de validation par l'agence
  review_note?: string | null; // message de refus visible par le client
  position: number;
  created_at: string;
}

export interface Submission {
  id: string;
  project_id: string;
  task_id?: string;
  file_url: string;
  file_path: string;
  file_name: string;
  created_at: string;
}

export interface Project {
  id: string;
  agency_id: string;
  client_name: string;
  description?: string;
  slug: string;
  share_token: string;
  created_at: string;
  tasks?: Task[];
  submissions?: Submission[];
}

/* Réglages de l'agence, affichés sur la page de ses clients (une ligne par agence) */
export interface AgencySettings {
  agency_id: string;
  agency_name: string | null;
  brand_color: string | null; // "#RRGGBB"
  logo_path: string | null;
  updated_at: string;
}

/* Modèle de checklist : une liste de tâches types, sans état (rien n'est « fait » dans un modèle) */
export interface TemplateTask {
  id: string;
  template_id: string;
  title: string;
  description?: string | null;
  kind: "action" | "document";
  position: number;
  due_in_days?: number | null; // délai en jours après la création de l'espace
}

export interface Template {
  id: string;
  agency_id: string;
  name: string;
  created_at: string;
  template_tasks?: TemplateTask[];
}
