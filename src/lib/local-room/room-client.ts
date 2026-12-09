"use client";

import { createContext, useContext } from 'react';
import { supabase } from '../../utils/supabase';

/**
 * The part of the data client the room uses. With an account it is the real Supabase client;
 * as a guest it is a query builder over browser storage (`guest-store.ts`). Components never
 * import the real client for room data, they ask the context, so one code path serves both.
 */
export type RoomClient = Pick<typeof supabase, 'from' | 'rpc' | 'channel' | 'removeChannel'>;

export const RoomDataContext = createContext<RoomClient>(supabase);

export function useRoomClient(): RoomClient {
  return useContext(RoomDataContext);
}
