export interface PlatformAccount {
  id: string;
  platform: string;
  name: string;
  credentialsRef?: string;
}
export interface ContentSource {
  id: string;
  platform: string;
  url: string;
  topic?: string;
}
export interface ContentItem {
  id: string;
  platform: string;
  sourceId: string;
  title?: string;
  text?: string;
  assets?: string[];
  tags?: string[];
  state?: string;
}
export interface Publication {
  id: string;
  platform: string;
  accountId: string;
  contentId: string;
  url?: string;
  status: string;
}
export interface Metric {
  id: string;
  platform: string;
  contentId?: string;
  publicationId?: string;
  name: string;
  value: number;
  at: number;
}
export interface Repository<T> {
  create(item: T): Promise<T>;
  update(id: string, patch: Partial<T>): Promise<T>;
  get(id: string): Promise<T | undefined>;
  list(filter?: Partial<T>): Promise<T[]>;
}
