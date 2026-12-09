'use client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { ReactNode } from 'react';

export function ConfirmDialog({ trigger, title, description, confirmLabel = 'Confirm', onConfirm, destructive = false }: { trigger: ReactNode; title: string; description: string; confirmLabel?: string; onConfirm: () => void; destructive?: boolean }) {
  return <Dialog><DialogTrigger asChild>{trigger}</DialogTrigger><DialogContent><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader><DialogFooter><DialogClose asChild><Button variant="secondary" type="button">Cancel</Button></DialogClose><DialogClose asChild><Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</Button></DialogClose></DialogFooter></DialogContent></Dialog>;
}
