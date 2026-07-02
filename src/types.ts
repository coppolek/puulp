export interface User {
  id: string;
  name: string;
  age: number;
  gender?: string;
  lookingFor?: string;
  distance?: number; // in meters
  maxDistance?: number; // in meters
  imageUrl: string;
  online: boolean;
  about: string;
  interests?: string[];
}

export interface ChatThread {
  id: string;
  user: User;
  lastMessage: string;
  unread: number;
  time: string;
}
