// Shared by the sync process (WebRTC, UPnP) and the starter (firewall), so it imports nothing.

/** UDP ports of the hub's WebRTC sockets: below the ephemeral ranges of Linux (32768–) and Windows (49152–), and
 * wide enough for several instances and devices (one port per address family and connection, `direct.ts`). */
export const ICE_PORTS: [number, number] = [29400, 29449];
