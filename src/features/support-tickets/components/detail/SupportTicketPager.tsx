import React from 'react';
import { Link } from 'react-router-dom';
import ChevronLeftOutlinedIcon from '@/components/icons/material/ChevronLeftOutlined';
import ChevronRightOutlinedIcon from '@/components/icons/material/ChevronRightOutlined';
import { translate } from '@/i18n';

type ChevronIcon = typeof ChevronLeftOutlinedIcon;

function PagerStep({ href, label, Icon }: { href: string | null; label: string; Icon: ChevronIcon }) {
  if (!href)
    return (
      <span aria-hidden="true" data-disabled="true">
        <Icon fontSize="small" />
      </span>
    );
  return (
    <Link to={href} aria-label={label} title={label}>
      <Icon aria-hidden="true" fontSize="small" />
    </Link>
  );
}

type Props = {
  locale: string;
  position: number;
  total: number;
  previousHref: string | null;
  nextHref: string | null;
};

/** Steps through the tickets of the list the user came from. */
export default function SupportTicketPager({ locale, position, total, previousHref, nextHref }: Props) {
  return (
    <nav className="ticket-detail-pager" aria-label={translate(locale, 'supportDirectory.pager')}>
      <span>{translate(locale, 'supportDirectory.position', { index: position, total })}</span>
      <PagerStep
        href={previousHref}
        label={translate(locale, 'supportDirectory.previousTicket')}
        Icon={ChevronLeftOutlinedIcon}
      />
      <PagerStep
        href={nextHref}
        label={translate(locale, 'supportDirectory.nextTicket')}
        Icon={ChevronRightOutlinedIcon}
      />
    </nav>
  );
}
