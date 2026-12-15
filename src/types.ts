export interface PlayerVitals {
  health: number;
  hunger: number;
  thirst: number;
  maxHealth: number;
  maxHunger: number;
  maxThirst: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  type: 'resource' | 'tool' | 'food' | 'drink' | 'asset';
  value?: number; // For trading
}

export interface GameState {
  vitals: PlayerVitals;
  inventory: InventoryItem[];
  currency: number;
  position: { x: number, y: number, z: number };
  lastUpdated: number;
}

export enum ResourceType {
  WOOD = 'wood',
  STONE = 'stone',
  METAL = 'metal',
  FOOD = 'food',
  WATER = 'water'
}

export interface ResourceNode {
  id: string;
  type: ResourceType;
  position: { x: number, y: number, z: number };
  amount: number;
}
