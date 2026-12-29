import {
  formatSlaMinutes,
  getAssigneeAvatarColor,
  getAvatarInitials,
  getSlaLabel,
  getSlaTone,
  priorityBorderColor,
} from '../ticketDisplay';
import type { TicketSla } from '../../types';

const buildSla = (overrides: Partial<TicketSla>): TicketSla => ({
  status: 'on-track',
  riskLevel: 'none',
  firstResponseBreached: false,
  resolutionBreached: false,
  hasFirstResponse: false,
  firstResponseDueAt: '',
  resolutionDueAt: '',
  firstResponseTargetMinutes: 0,
  resolutionTargetMinutes: 0,
  remainingMinutes: 0,
  elapsedMinutes: 0,
  progressPercent: 0,
  reason: '',
  ...overrides,
});

describe('support ticket utils', () => {
  it('maps priority to left border classes', () => {
    expect(priorityBorderColor('critical')).toBe('border-l-red-500');
    expect(priorityBorderColor('high')).toBe('border-l-indigo-500');
    expect(priorityBorderColor('medium')).toBe('border-l-blue-400');
    expect(priorityBorderColor('low')).toBe('border-l-slate-300');
  });

  it('formats avatar initials with locale awareness', () => {
    expect(getAvatarInitials('Ayse Yilmaz', 'en')).toBe('AY');
    expect(getAvatarInitials('ışık', 'tr')).toBe('IŞ');
    expect(getAvatarInitials('', 'tr')).toBe('?');
  });

  it('keeps assignee avatar color deterministic', () => {
    expect(getAssigneeAvatarColor('Ada Lovelace')).toBe(getAssigneeAvatarColor('Ada Lovelace'));
  });

  it('maps SLA status and risk to UI tone and labels', () => {
    expect(getSlaTone(null)).toBe('neutral');
    expect(getSlaTone(buildSla({ status: 'breached' }))).toBe('danger');
    expect(getSlaTone(buildSla({ riskLevel: 'medium' }))).toBe('warning');
    expect(getSlaTone(buildSla({ status: 'met' }))).toBe('success');
    expect(getSlaLabel(buildSla({ status: 'at-risk' }), 'en')).toBe('At risk');
    expect(getSlaLabel(buildSla({ status: 'breached' }), 'tr')).toBe('SLA ihlali');
  });

  it('formats SLA minutes into compact Turkish units', () => {
    expect(formatSlaMinutes(45)).toBe('45 dk');
    expect(formatSlaMinutes(125)).toBe('2 sa 5 dk');
    expect(formatSlaMinutes(24 * 60 + 120)).toBe('1 g 2 sa');
  });
});
