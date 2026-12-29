import type { CallView } from '../types';

const hasJoined = (room: CallView, userId: number | undefined) =>
  Boolean(room.participants?.some(participant => participant.userId === userId));

export const activeMembers = (room: CallView) => room.members.filter(member => hasJoined(room, member.userId));

/** Members who could still join, without this member. */
export const invitedMembers = (room: CallView, selfId: number) =>
  room.members.filter(member => member.userId !== selfId && !hasJoined(room, member.userId));

/** This member is in the room, but another tab or device owns that seat. */
export const isOpenElsewhere = (room: CallView | undefined, selfId: number | undefined) =>
  Boolean(room && !room.owned && hasJoined(room, selfId));

export const memberNames = (members: { name: string }[]) => members.map(member => member.name).join(', ');
