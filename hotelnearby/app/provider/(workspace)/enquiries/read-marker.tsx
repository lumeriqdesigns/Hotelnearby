'use client';

import { useEffect } from 'react';
import { markEnquiryRead } from './actions';

export function EnquiryReadMarker({ enquiryId, unread }: { enquiryId: string; unread: boolean }) {
  useEffect(() => {
    if (unread) void markEnquiryRead(enquiryId);
  }, [enquiryId, unread]);
  return null;
}
