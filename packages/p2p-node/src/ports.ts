// Shared by the sync process (WebRTC, UPnP) and the starter (firewall), so it imports nothing.

/** UDP ports of the node's WebRTC sockets: below the ephemeral ranges of Linux (32768–) and Windows (49152–), and
 * wide enough for several instances and devices (werift takes one port per local address and connection). */
export const ICE_PORTS: [number, number] = [29400, 29449];
