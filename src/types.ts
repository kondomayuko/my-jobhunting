export type Decision = 'undecided' | 'apply' | 'skip';

export type ApplicationStatus =
  | 'not_applied'
  | 'preparing'
  | 'applied'
  | 'document_passed'
  | 'interviewing'
  | 'final_interview'
  | 'offer'
  | 'rejected'
  | 'withdrawn';

export interface StatusEvent {
  id: string;
  date: string;
  status: ApplicationStatus;
  note?: string;
}

export interface Job {
  id: string;
  company: string;
  title: string;
  industry: string;
  location: string;
  url?: string;
  salary?: string;
  deadline?: string;
  description?: string;
  notes?: string;
  source?: string;
  decision: Decision;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
  history: StatusEvent[];
}

export interface JobDraft {
  company: string;
  title: string;
  industry: string;
  location: string;
  url?: string;
  salary?: string;
  deadline?: string;
  description?: string;
  notes?: string;
  source?: string;
}

export interface IndustryStats {
  industry: string;
  total: number;
  applied: number;
  documentPassed: number;
  interviewing: number;
  offers: number;
  rejected: number;
  documentRate: number;
  interviewRate: number;
  offerRate: number;
}
