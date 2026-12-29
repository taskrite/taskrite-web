import React from 'react';
import { useSearchParams } from 'react-router-dom';

type Options = {
  productId: number | null;
  authorized: boolean;
  /** The dialog opens once the first queue request has finished. */
  queueLoading: boolean;
  onOpen: () => void;
};

/** Opens the "new ticket" dialog for links built by `createTicketHref`, once per link. */
export function useNewTicketIntent({ productId, authorized, queueLoading, onOpen }: Options) {
  const [searchParams, setSearchParams] = useSearchParams();
  const handled = React.useRef(false);

  React.useEffect(() => {
    if (searchParams.get('newTicket') !== '1') {
      handled.current = false;
      return;
    }
    if (queueLoading || handled.current || !productId || !authorized) return;
    handled.current = true;
    const nextParams = new URLSearchParams(searchParams);
    const expectedProductId = nextParams.get('createProductId');
    nextParams.delete('newTicket');
    nextParams.delete('createProductId');
    setSearchParams(nextParams, { replace: true });
    if (expectedProductId !== null && Number(expectedProductId) !== productId) return;
    onOpen();
  }, [queueLoading, searchParams, setSearchParams, productId, authorized, onOpen]);
}
