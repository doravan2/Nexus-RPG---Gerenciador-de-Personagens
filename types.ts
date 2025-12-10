export interface EntityImage {
  id: string;
  url: string;
  caption?: string;
}

export interface RPGItem {
  id: string;
  name: string;
  description: string;
  quantity: number;
  imageUrl?: string;
}

export interface RPGAbility {
  id: string;
  name: string;
  description: string;
  cost?: string;
}

export interface RPGSkill {
  id: string;
  name: string;
  level: number; // e.g., rank or bonus
  attribute: string;
}

export interface RPGPower {
  id: string;
  name: string;
  description: string;
  type: string; // e.g., Magic, Divine, Psi
  damage?: string;
}

export interface Group {
  id: string;
  name: string;
  imageUrl?: string; // Added image support for groups
}

export interface Character {
  id: string;
  name: string;
  groupId?: string; // Optional link to a group
  bio: string;
  portraitUrl: string;
  
  // Stats based on the provided image
  attributes: {
    agi: number; // Agilidade
    for: number; // Força
    int: number; // Intelecto
    vig: number; // Vigor
    per: number; // Percepção/Presença
  };

  // Lists
  images: EntityImage[];
  items: RPGItem[];
  abilities: RPGAbility[]; // Habilidades
  skills: RPGSkill[];     // Perícias
  powers: RPGPower[];     // Poderes
}

export enum Tab {
  OVERVIEW = 'Geral',
  STATS = 'Atributos',
  ITEMS = 'Inventário',
  ABILITIES = 'Habilidades',
  SKILLS = 'Perícias',
  POWERS = 'Poderes',
  GALLERY = 'Galeria',
}