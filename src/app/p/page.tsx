import type { Metadata } from 'next';
import { SharedPack } from '@/components/SharedPack';

export const metadata: Metadata = { title: 'A shared rulebook, Unwritten' };

export default function SharedPage() {
  return <SharedPack />;
}
