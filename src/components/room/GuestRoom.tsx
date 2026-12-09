"use client";

import { useState } from 'react';
import { GUEST_USER_ID, createLocalRoomClient, openGuestStorage } from '../../lib/local-room/guest-store';
import { RoomDataContext, type RoomClient } from '../../lib/local-room/room-client';
import DaisyHome from './DaisyHome';

/**
 * The room for someone who has not signed in. Every panel reads and writes through a client that
 * keeps rows in this browser, so nothing is sent to the account backend.
 */
export default function GuestRoom() {
  const [local] = useState(() => {
    const { storage, persistent } = openGuestStorage();
    return { persistent, client: createLocalRoomClient(storage, { events: window }) as unknown as RoomClient };
  });
  return <RoomDataContext.Provider value={local.client}>
    <DaisyHome userId={GUEST_USER_ID} username="bạn" guest={{ persistent: local.persistent }} />
  </RoomDataContext.Provider>;
}
