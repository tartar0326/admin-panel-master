export interface CategoryOption {
  tag: string;
  name: string;
  nameVi?: string;
  nameEn?: string;
}

export interface Category {
  id: string;
  tag: string;
  name: string;
  nameVi?: string;
  nameEn?: string;
  parentTag?: string | null;
  level: number;
  children?: Category[];
}
